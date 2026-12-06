import fs from 'fs';
import path from 'path';
import { db } from './database';
import { DATABASE_URL, DATA_DIR } from '../config/index';
import { pgExecutor } from './pg';
import { redactPII } from './observability';

const AUDIT_LOG_PATH = path.join(DATA_DIR || path.join(process.cwd(), 'data'), 'audit.log');
const isPostgresActive = Boolean(DATABASE_URL && DATABASE_URL.trim().length > 0);

// Audit trail (compliance): dual-persisted (SQLite/PostgreSQL indexed table + append-only JSONL file)
// for security-sensitive domain events (`user.registered`, `user.deleted`, etc.).
// Called from controllers AFTER mutations succeed. Delivery is best-effort by design.
export function audit(event: string, actorId: string, details: Record<string, unknown> = {}): void {
  const orgId = typeof details.orgId === 'string' ? details.orgId : null;
  const now = new Date();
  const id = globalThis.crypto.randomUUID();
  const entry = {
    id,
    timestamp: now.toISOString(),
    event,
    actorId,
    orgId,
    details,
  };

  // Redact PII (emails/secrets) before emitting to stdout logs
  const safeConsoleEntry = {
    ...entry,
    details: redactPII(details),
  };
  const line = JSON.stringify(safeConsoleEntry) + '\n';
  console.log('[AUDIT]', JSON.stringify(safeConsoleEntry));

  const aggregateType = event.split('.')[0] || 'domain';
  const aggregateId = (details.targetUserId as string) || (details.targetId as string) || orgId || actorId;
  const detailsJson = JSON.stringify(details);
  const outboxPayloadJson = JSON.stringify({ ...details, actorId, orgId });

  if (isPostgresActive) {
    pgExecutor
      .query(
        `INSERT INTO audit_logs (id, timestamp, event, actor_id, org_id, details)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, entry.timestamp, event, actorId, orgId, detailsJson]
      )
      .catch(() => undefined);

    pgExecutor
      .query(
        `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload, status, retry_count, created_at)
         VALUES ($1, $2, $3, $4, $5, 'pending', 0, $6)`,
        [id, aggregateType, aggregateId, event, outboxPayloadJson, entry.timestamp]
      )
      .catch(() => undefined);
  } else {
    try {
      db.prepare(
        `INSERT INTO audit_logs (id, timestamp, event, actor_id, org_id, details)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, entry.timestamp, event, actorId, orgId, detailsJson);

      // Also persist to transactional outbox for customer webhooks
      db.prepare(
        `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload, status, retry_count, created_at)
         VALUES (?, ?, ?, ?, ?, 'pending', 0, ?)`
      ).run(
        id,
        aggregateType,
        aggregateId,
        event,
        outboxPayloadJson,
        entry.timestamp
      );
    } catch {
      // best-effort persistence — table might not be migrated in very early tests
    }
  }

  const dir = path.dirname(AUDIT_LOG_PATH);
  fs.promises
    .mkdir(dir, { recursive: true })
    .then(() => fs.promises.appendFile(AUDIT_LOG_PATH, line, 'utf-8'))
    .catch(() => {
      // fail silently — audit should never break the app
    });
}

export function emitOutboxEvent(
  aggregateType: string,
  aggregateId: string,
  eventType: string,
  payload: Record<string, unknown>
): void {
  const id = globalThis.crypto.randomUUID();
  const now = new Date().toISOString();
  const payloadJson = JSON.stringify(payload);
  if (isPostgresActive) {
    pgExecutor
      .query(
        `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload, status, retry_count, created_at)
         VALUES ($1, $2, $3, $4, $5, 'pending', 0, $6)`,
        [id, aggregateType, aggregateId, eventType, payloadJson, now]
      )
      .catch(() => undefined);
    return;
  }
  try {
    db.prepare(
      `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload, status, retry_count, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', 0, ?)`
    ).run(id, aggregateType, aggregateId, eventType, payloadJson, now);
  } catch {
    // best-effort
  }
}
