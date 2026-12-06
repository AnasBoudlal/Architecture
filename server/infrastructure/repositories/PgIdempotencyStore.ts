import { IIdempotencyStore, IdempotencyRecord } from '../../domain/interfaces/IIdempotencyStore';
import { pgExecutor } from '../pg';

interface PgIdempotencyRow {
  key: string;
  org_id: string | null;
  user_id: string | null;
  request_path: string;
  request_hash: string;
  response_status: number;
  response_body: string;
  created_at: string;
  expires_at: string;
}

export class PgIdempotencyStore implements IIdempotencyStore {
  async get(key: string): Promise<IdempotencyRecord | null> {
    try {
      const result = await pgExecutor.query<PgIdempotencyRow>(
        'SELECT * FROM idempotency_keys WHERE key = $1',
        [key]
      );
      const row = result.rows[0];
      if (!row) return null;
      return {
        key: row.key,
        orgId: row.org_id,
        userId: row.user_id,
        requestPath: row.request_path,
        requestHash: row.request_hash,
        responseStatus: row.response_status,
        responseBody: row.response_body,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
      };
    } catch {
      return null;
    }
  }

  async upsert(record: IdempotencyRecord): Promise<void> {
    try {
      await pgExecutor.query(
        `INSERT INTO idempotency_keys (key, org_id, user_id, request_path, request_hash, response_status, response_body, created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT(key) DO UPDATE SET
           response_status = EXCLUDED.response_status,
           response_body = EXCLUDED.response_body,
           expires_at = EXCLUDED.expires_at`,
        [
          record.key,
          record.orgId,
          record.userId,
          record.requestPath,
          record.requestHash,
          record.responseStatus,
          record.responseBody,
          record.createdAt,
          record.expiresAt,
        ]
      );
    } catch {
      // Non-blocking persistence failure
    }
  }
}
