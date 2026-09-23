import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import {
  loginAccountLimiter,
  getNormalizedEmail,
  _resetLoginAccountLimiter,
  _reset,
} from './loginAccountLimiter';
import * as redisModule from '../../infrastructure/redis';

function createMockReqRes(body: Record<string, unknown> = {}) {
  const req = {
    body,
  } as Request;

  let statusCode: number | null = null;
  let jsonBody: unknown = null;

  const res = {
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((data: unknown) => {
      jsonBody = data;
      return res;
    }),
    setHeader: vi.fn(),
    getHeader: vi.fn(),
  } as unknown as Response;

  const next = vi.fn() as NextFunction;

  return {
    req,
    res,
    next,
    getStatus: () => statusCode,
    getJson: () => jsonBody,
  };
}

describe('loginAccountLimiter', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await _resetLoginAccountLimiter();
  });

  describe('getNormalizedEmail', () => {
    it('normalizes lowercase and trims whitespace', () => {
      const req = { body: { email: '  User@Example.COM  ' } } as Request;
      expect(getNormalizedEmail(req)).toBe('user@example.com');
    });

    it('returns null for missing, non-string, or empty email', () => {
      expect(getNormalizedEmail({ body: {} } as Request)).toBeNull();
      expect(getNormalizedEmail({ body: { email: 123 } } as Request)).toBeNull();
      expect(getNormalizedEmail({ body: { email: '   ' } } as Request)).toBeNull();
    });
  });

  describe('In-Memory Map Fallback (REDIS_URL unset)', () => {
    it('skips throttling and calls next() when email is missing', () => {
      const { req, res, next } = createMockReqRes({});
      loginAccountLimiter(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('allows up to 10 attempts per 15 minutes, then returns 429 with expected message', () => {
      const email = 'user@example.com';

      // Attempts 1 to 10 should pass
      for (let i = 0; i < 10; i++) {
        const { req, res, next } = createMockReqRes({ email: '  USER@example.COM ' });
        loginAccountLimiter(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
      }

      // 11th attempt should trigger 429
      const { req, res, next, getStatus, getJson } = createMockReqRes({ email });
      loginAccountLimiter(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(getStatus()).toBe(429);
      expect(getJson()).toEqual({
        message: 'Too many login attempts for this account, please try again later',
      });
    });

    it('isolates rate limits between different accounts', () => {
      // Exhaust limits for account A
      for (let i = 0; i < 10; i++) {
        const { req, res, next } = createMockReqRes({ email: 'account-a@example.com' });
        loginAccountLimiter(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
      }

      const { req: reqA, res: resA, next: nextA } = createMockReqRes({ email: 'account-a@example.com' });
      loginAccountLimiter(reqA, resA, nextA);
      expect(nextA).not.toHaveBeenCalled();

      // Account B should still succeed
      const { req: reqB, res: resB, next: nextB } = createMockReqRes({ email: 'account-b@example.com' });
      loginAccountLimiter(reqB, resB, nextB);
      expect(nextB).toHaveBeenCalledTimes(1);
    });

    it('resets in-memory bucket using _reset hook', async () => {
      for (let i = 0; i < 10; i++) {
        const { req, res, next } = createMockReqRes({ email: 'reset-test@example.com' });
        loginAccountLimiter(req, res, next);
      }

      // 11th fails
      const { req: failReq, res: failRes, next: failNext } = createMockReqRes({ email: 'reset-test@example.com' });
      loginAccountLimiter(failReq, failRes, failNext);
      expect(failNext).not.toHaveBeenCalled();

      // Reset
      await _reset();

      // 12th now passes after reset
      const { req: passReq, res: passRes, next: passNext } = createMockReqRes({ email: 'reset-test@example.com' });
      loginAccountLimiter(passReq, passRes, passNext);
      expect(passNext).toHaveBeenCalledTimes(1);
    });
  });

  describe('Redis Distributed Path (REDIS_URL configured)', () => {
    it('uses RedisStore via getRedisClient with rl:login: prefix and normalized email', async () => {
      const redisStoreMap = new Map<string, number>();

      const mockRedisClient = {
        call: vi.fn().mockImplementation(async (cmd: string, ...args: any[]) => {
          if (cmd === 'SCRIPT' && args[0] === 'LOAD') {
            return 'mocksha123';
          }
          if (cmd === 'EVALSHA') {
            // Key is args[2] in EVALSHA <sha> 1 <key> <windowMs>
            const key = String(args[2]);
            const current = (redisStoreMap.get(key) ?? 0) + 1;
            redisStoreMap.set(key, current);
            return [current, 60000];
          }
          return 'OK';
        }),
        keys: vi.fn().mockResolvedValue(['rl:login:user@example.com']),
        del: vi.fn().mockImplementation(async (...keys: string[]) => {
          for (const k of keys) redisStoreMap.delete(k);
          return keys.length;
        }),
      };

      vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(mockRedisClient as any);
      await _resetLoginAccountLimiter();

      const { req, res, next } = createMockReqRes({ email: '  User@Example.Com  ' });
      loginAccountLimiter(req, res, next);

      // Verify Redis EVALSHA or SCRIPT was invoked
      expect(mockRedisClient.call).toHaveBeenCalled();

      // Verify _reset clears Redis keys
      await _reset();
      expect(mockRedisClient.keys).toHaveBeenCalledWith('rl:login:*');
      expect(mockRedisClient.del).toHaveBeenCalledWith('rl:login:user@example.com');
    });
  });
});
