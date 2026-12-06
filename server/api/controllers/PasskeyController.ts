import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { PasskeyService } from '../../domain/services/PasskeyService';
import { ActiveUserRequest } from '../middleware/requireActiveUser';
import { IS_PROD, ACCESS_COOKIE_MAX_AGE_MS, REFRESH_COOKIE_MAX_AGE_MS } from '../../config/index';
import { SessionTokens } from '../../domain/services/AuthService';

const ACCESS_COOKIE = {
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax' as const,
  maxAge: ACCESS_COOKIE_MAX_AGE_MS,
  path: '/',
};

const REFRESH_COOKIE = {
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax' as const,
  maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  path: '/',
};

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const CHALLENGE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax' as const,
  maxAge: CHALLENGE_TTL_MS,
  path: '/',
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax' as const,
  path: '/',
};

interface StoredChallenge {
  challenge: string;
  userId?: string;
  expiresAt: number;
}

/**
 * Server-side single-use WebAuthn challenge store.
 * Prevents replay attacks against synced passkeys (whose signCount stays 0)
 * by binding each opaque cookie handle to a one-time server challenge record
 * that is atomically deleted upon verification.
 */
const challengeStore = new Map<string, StoredChallenge>();

function storeChallenge(challenge: string, userId?: string): string {
  const now = Date.now();
  // Prune expired entries opportunistically
  if (challengeStore.size > 1000) {
    for (const [k, v] of challengeStore) {
      if (v.expiresAt <= now) challengeStore.delete(k);
    }
  }
  const handle = crypto.randomBytes(24).toString('base64url');
  challengeStore.set(handle, {
    challenge,
    userId,
    expiresAt: now + CHALLENGE_TTL_MS,
  });
  return handle;
}

function consumeChallenge(handle: string, expectedUserId?: string): string | null {
  const entry = challengeStore.get(handle);
  if (!entry) return null;
  challengeStore.delete(handle); // Single-use: consume atomically
  if (entry.expiresAt <= Date.now()) return null;
  if (expectedUserId && entry.userId !== expectedUserId) return null;
  return entry.challenge;
}

export class PasskeyController {
  constructor(private readonly passkeyService: PasskeyService) {}

  private setSession(res: Response, tokens: SessionTokens): void {
    res.cookie('access', tokens.access, ACCESS_COOKIE);
    res.cookie('refresh', tokens.refresh, REFRESH_COOKIE);
  }

  getRegistrationOptions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = (req as ActiveUserRequest).account;
      if (!user) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }
      const options = await this.passkeyService.generateRegistrationOptions(user);
      const handle = storeChallenge(options.challenge, user.id);
      res.cookie('passkey_reg_challenge', handle, CHALLENGE_COOKIE_OPTIONS);
      res.json(options);
    } catch (err) {
      next(err);
    }
  };

  verifyRegistration = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = (req as ActiveUserRequest).account;
      if (!user) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }
      const handle = req.cookies?.passkey_reg_challenge;
      if (!handle || typeof handle !== 'string') {
        res.status(400).json({ message: 'Missing or expired passkey registration challenge' });
        return;
      }

      const { response, name } = req.body || {};
      if (!response) {
        res.status(400).json({ message: 'Missing passkey registration response' });
        return;
      }

      res.clearCookie('passkey_reg_challenge', CLEAR_COOKIE_OPTIONS);
      const expectedChallenge = consumeChallenge(handle, user.id);
      if (!expectedChallenge) {
        res.status(400).json({ message: 'Missing or expired passkey registration challenge' });
        return;
      }

      const credential = await this.passkeyService.verifyRegistration(
        user,
        response,
        expectedChallenge,
        name
      );

      res.status(201).json({
        verified: true,
        credential: {
          id: credential.id,
          name: credential.name,
          deviceType: credential.deviceType,
          backedUp: credential.backedUp,
          createdAt: credential.createdAt,
          lastUsedAt: credential.lastUsedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  };

  getAuthenticationOptions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawEmail = req.body?.email ?? req.query.email;
      const email = typeof rawEmail === 'string' && rawEmail.trim() ? rawEmail.trim() : undefined;
      const options = await this.passkeyService.generateAuthenticationOptions(email);
      const handle = storeChallenge(options.challenge);
      res.cookie('passkey_auth_challenge', handle, CHALLENGE_COOKIE_OPTIONS);
      res.json(options);
    } catch (err) {
      next(err);
    }
  };

  verifyAuthentication = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const handle = req.cookies?.passkey_auth_challenge;
      if (!handle || typeof handle !== 'string') {
        res.status(400).json({ message: 'Missing or expired passkey authentication challenge' });
        return;
      }

      const { response } = req.body || {};
      if (!response) {
        res.status(400).json({ message: 'Missing passkey authentication response' });
        return;
      }

      res.clearCookie('passkey_auth_challenge', CLEAR_COOKIE_OPTIONS);
      const expectedChallenge = consumeChallenge(handle);
      if (!expectedChallenge) {
        res.status(400).json({ message: 'Missing or expired passkey authentication challenge' });
        return;
      }

      const result = await this.passkeyService.verifyAuthentication(
        response,
        expectedChallenge,
        req.ip
      );

      this.setSession(res, result.tokens);

      res.json({
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
        emailVerified: result.user.isVerified,
        orgId: result.org.id,
      });
    } catch (err) {
      next(err);
    }
  };

  listCredentials = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authUser = (req as ActiveUserRequest).user;
      if (!authUser) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }
      const credentials = await this.passkeyService.listCredentials(authUser.userId);
      res.json(
        credentials.map((c) => ({
          id: c.id,
          name: c.name,
          deviceType: c.deviceType,
          backedUp: c.backedUp,
          createdAt: c.createdAt,
          lastUsedAt: c.lastUsedAt,
        }))
      );
    } catch (err) {
      next(err);
    }
  };

  deleteCredential = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authUser = (req as ActiveUserRequest).user;
      if (!authUser) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }
      const { id } = req.params;
      if (!id) {
        res.status(400).json({ message: 'Credential ID required' });
        return;
      }
      await this.passkeyService.deleteCredential(id, authUser.userId);
      res.json({ success: true, message: 'Passkey deleted' });
    } catch (err) {
      next(err);
    }
  };
}
