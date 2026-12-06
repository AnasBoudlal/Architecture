import { ComplianceExportSnapshot, IComplianceRepository } from '../../domain/interfaces/IComplianceRepository';
import { db } from '../database';
import { redactPII } from '../observability';

export class SqliteComplianceRepository implements IComplianceRepository {
  async collectUserExport(userId: string, orgId: string): Promise<ComplianceExportSnapshot> {
    let org: Record<string, unknown> | null = null;
    let subs: Record<string, unknown> | null = null;
    let keys: Record<string, unknown>[] = [];
    let auditLogs: Record<string, unknown>[] = [];

    try {
      const rawOrg = db
        .prepare('SELECT id, name, slug, plan, status, created_at FROM organizations WHERE id = ?')
        .get(orgId) as Record<string, unknown> | undefined;
      if (rawOrg) {
        org = {
          id: rawOrg.id,
          name: rawOrg.name,
          slug: rawOrg.slug,
          plan: rawOrg.plan,
          status: rawOrg.status,
          createdAt: rawOrg.created_at,
        };
      }
    } catch {}

    try {
      const rawSubs = db
        .prepare('SELECT plan, status, provider, current_period_end, seats, created_at, updated_at FROM subscriptions WHERE org_id = ?')
        .get(orgId) as Record<string, unknown> | undefined;
      if (rawSubs) {
        subs = {
          plan: rawSubs.plan,
          status: rawSubs.status,
          provider: rawSubs.provider,
          currentPeriodEnd: rawSubs.current_period_end,
          seats: rawSubs.seats,
          createdAt: rawSubs.created_at,
          updatedAt: rawSubs.updated_at,
        };
      }
    } catch {}

    try {
      const rawKeys = db
        .prepare('SELECT id, name, key_prefix, scopes, created_at, last_used_at, expires_at FROM api_keys WHERE user_id = ?')
        .all(userId) as Record<string, unknown>[];
      keys = (rawKeys || []).map((k) => ({
        id: k.id,
        name: k.name,
        keyPrefix: k.key_prefix,
        scopes: typeof k.scopes === 'string' ? JSON.parse(k.scopes) : k.scopes,
        createdAt: k.created_at,
        lastUsedAt: k.last_used_at,
        expiresAt: k.expires_at,
      }));
    } catch {}

    try {
      const rawAudit = db
        .prepare('SELECT id, timestamp, event, actor_id, org_id, details FROM audit_logs WHERE actor_id = ? ORDER BY timestamp DESC')
        .all(userId) as Record<string, unknown>[];
      auditLogs = (rawAudit || []).map((a) => ({
        id: a.id,
        timestamp: a.timestamp,
        event: a.event,
        actorId: a.actor_id,
        orgId: a.org_id,
        details: typeof a.details === 'string' ? JSON.parse(a.details) : a.details,
      }));
    } catch {}

    return { org, subs, keys, audit: auditLogs };
  }

  async softDeleteUser(userId: string, deletedAt: Date, purgeDueAt: Date): Promise<boolean> {
    try {
      db.prepare('UPDATE users SET is_active = 0, deleted_at = ?, purge_due_at = ? WHERE id = ?').run(
        deletedAt.toISOString(),
        purgeDueAt.toISOString(),
        userId
      );
      return true;
    } catch {
      return false;
    }
  }

  async revokeUserTokens(userId: string): Promise<void> {
    try {
      db.prepare('DELETE FROM refresh_tokens WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM auth_tokens WHERE user_id = ?').run(userId);
    } catch {}
  }

  async anonymizeUserAuditLogs(userId: string, userEmail: string): Promise<void> {
    try {
      const logs = db
        .prepare('SELECT id, details FROM audit_logs WHERE actor_id = ?')
        .all(userId) as { id: string; details: string }[];
      const updateStmt = db.prepare("UPDATE audit_logs SET actor_id = 'anonymized', details = ? WHERE id = ?");
      for (const log of logs) {
        let clean = log.details;
        try {
          clean = JSON.stringify(redactPII(JSON.parse(log.details)));
        } catch {
          clean = clean.replace(userEmail, '***');
        }
        updateStmt.run(clean, log.id);
      }
    } catch {}
  }
}
