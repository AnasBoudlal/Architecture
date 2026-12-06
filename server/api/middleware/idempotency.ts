import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../../config/index';
import { IIdempotencyStore } from '../../domain/interfaces/IIdempotencyStore';
import { idempotencyStore } from '../../infrastructure/repositories/SharedUserRepository';

// In-flight lock to prevent concurrent TOCTOU duplicate execution
const inFlightKeys = new Set<string>();

/**
 * Resolves a verified caller identity scope (`userId` + `orgId`) from the
 * request JWT/Bearer/cookie so idempotency keys are strictly isolated per
 * tenant and user. Prevents cross-tenant and unauthenticated response replay.
 */
interface ScopedRequest extends Request {
  user?: { userId?: string; orgId?: string };
  account?: { id?: string };
  tenant?: { orgId?: string };
}

function resolveVerifiedCallerScope(req: ScopedRequest): { userId: string | null; orgId: string | null; scopePrefix: string } {
  const existingUserId = req.account?.id || req.user?.userId || null;
  const existingOrgId = req.tenant?.orgId || req.user?.orgId || null;
  if (existingUserId) {
    return {
      userId: existingUserId,
      orgId: existingOrgId,
      scopePrefix: `u:${existingUserId}:o:${existingOrgId ?? 'none'}`,
    };
  }

  const authHeader = req.headers.authorization;
  const cookieToken = req.cookies?.access ?? req.cookies?.token;
  let token: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (cookieToken && typeof cookieToken === 'string') {
    token = cookieToken;
  }

  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET) as { userId?: string; orgId?: string; purpose?: string };
      if (payload?.userId && !payload.purpose) {
        const requestedOrg =
          (typeof req.headers['x-organization-id'] === 'string' && req.headers['x-organization-id']) ||
          (typeof req.cookies?.active_org_id === 'string' && req.cookies.active_org_id) ||
          payload.orgId ||
          null;
        return {
          userId: payload.userId,
          orgId: requestedOrg,
          scopePrefix: `u:${payload.userId}:o:${requestedOrg ?? 'none'}`,
        };
      }
    } catch {
      // Invalid/expired token: treat as unauthenticated so replay never occurs
      return { userId: null, orgId: null, scopePrefix: 'anon' };
    }
  }

  return { userId: null, orgId: null, scopePrefix: 'anon' };
}

function shouldCacheStatus(statusCode: number): boolean {
  // Never cache 401/403 (auth/RBAC failures), 429 (rate-limit), or 5xx (transient server errors)
  if (statusCode === 401 || statusCode === 403 || statusCode === 429) return false;
  return statusCode >= 200 && statusCode < 500;
}

export function createIdempotencyMiddleware(store: IIdempotencyStore) {
  return function idempotencyMiddleware(req: Request, res: Response, next: NextFunction): void {
    // Only intercept POST requests
    if (req.method !== 'POST') {
      next();
      return;
    }

    const rawKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];
    if (!rawKey) {
      next();
      return;
    }

    const idempotencyKey = String(rawKey).trim();
    if (idempotencyKey.length === 0 || idempotencyKey.length > 255) {
      res.status(400).json({ message: 'Invalid Idempotency-Key header length. Must be between 1 and 255 characters.' });
      return;
    }

    const callerScope = resolveVerifiedCallerScope(req);
    const scopedKey = `${callerScope.scopePrefix}:${idempotencyKey}`;

    const bodyString = req.body ? JSON.stringify(req.body) : '';
    const requestHash = crypto
      .createHash('sha256')
      .update(`${req.method}:${req.originalUrl || req.url}:${bodyString}`)
      .digest('hex');

    const now = new Date();

    (async () => {
      try {
        const existing = await store.get(scopedKey);

        if (existing) {
          const expiresAt = new Date(existing.expiresAt);
          if (expiresAt > now) {
            // Defense-in-depth tenant/user verification before replay
            if (
              (existing.userId && existing.userId !== callerScope.userId) ||
              (existing.orgId && existing.orgId !== callerScope.orgId)
            ) {
              res.status(403).json({
                message: 'Idempotency-Key belongs to another tenant or actor.',
                code: 'IDEMPOTENCY_FORBIDDEN',
              });
              return;
            }

            if (existing.requestHash !== requestHash) {
              res.status(422).json({
                message: 'Idempotency-Key already used with different request payload.',
                code: 'IDEMPOTENCY_CONFLICT',
              });
              return;
            }

            res.setHeader('Idempotency-Replayed', 'true');
            res.setHeader('Idempotency-Key', idempotencyKey);
            res.status(existing.responseStatus);

            try {
              const parsed = JSON.parse(existing.responseBody);
              res.json(parsed);
            } catch {
              res.send(existing.responseBody);
            }
            return;
          }
        }

        if (inFlightKeys.has(scopedKey)) {
          res.status(409).json({
            message: 'A request with this Idempotency-Key is already in progress.',
            code: 'IDEMPOTENCY_IN_PROGRESS',
          });
          return;
        }

        inFlightKeys.add(scopedKey);

        const originalSend = res.send;
        let bodySent: unknown = null;

        res.send = function (chunk: unknown) {
          bodySent = chunk;
          return originalSend.apply(this, arguments as unknown as [unknown]);
        };

        const releaseLock = () => {
          inFlightKeys.delete(scopedKey);
        };

        res.on('close', releaseLock);
        res.on('finish', () => {
          releaseLock();
          if (shouldCacheStatus(res.statusCode) && bodySent != null) {
            const bodyToStore = typeof bodySent === 'string' ? bodySent : JSON.stringify(bodySent);
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
            const scopedReq = req as ScopedRequest;
            const orgId = scopedReq.tenant?.orgId || callerScope.orgId || null;
            const userId = scopedReq.user?.userId || scopedReq.account?.id || callerScope.userId || null;

            void store.upsert({
              key: scopedKey,
              orgId,
              userId,
              requestPath: req.originalUrl || req.url,
              requestHash,
              responseStatus: res.statusCode,
              responseBody: bodyToStore,
              createdAt: now.toISOString(),
              expiresAt: expiresAt.toISOString(),
            });
          }
        });

        next();
      } catch (err) {
        inFlightKeys.delete(scopedKey);
        next(err);
      }
    })();
  };
}

export const idempotency = createIdempotencyMiddleware(idempotencyStore);
