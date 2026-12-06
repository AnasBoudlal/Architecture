import { IIdempotencyStore, IdempotencyRecord } from '../../domain/interfaces/IIdempotencyStore';
import { db } from '../database';

interface SqliteIdempotencyRow {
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

export class SqliteIdempotencyStore implements IIdempotencyStore {
  async get(key: string): Promise<IdempotencyRecord | null> {
    try {
      const row = db
        .prepare('SELECT * FROM idempotency_keys WHERE key = ?')
        .get(key) as SqliteIdempotencyRow | undefined;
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
      db.prepare(
        `INSERT INTO idempotency_keys (key, org_id, user_id, request_path, request_hash, response_status, response_body, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           response_status = excluded.response_status,
           response_body = excluded.response_body,
           expires_at = excluded.expires_at`
      ).run(
        record.key,
        record.orgId,
        record.userId,
        record.requestPath,
        record.requestHash,
        record.responseStatus,
        record.responseBody,
        record.createdAt,
        record.expiresAt
      );
    } catch {
      // Non-blocking persistence failure
    }
  }
}
