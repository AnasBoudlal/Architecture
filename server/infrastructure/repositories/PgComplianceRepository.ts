import { ComplianceExportSnapshot, IComplianceRepository } from '../../domain/interfaces/IComplianceRepository';
import { pgExecutor } from '../pg';
import { redactPII } from '../observability';

export class PgComplianceRepository implements IComplianceRepository {
  async collectUserExport(userId: string, orgId: string): Promise<ComplianceExportSnapshot> {
    let org: Record<string, unknown> | null = null;
    let subs: Record<string, unknown> | null = null;
    let keys: Record<string, unknown>[] = [];
    let auditLogs: Record<string, unknown>[] = [];

    try {
      const res = await pgExecutor.query<Record<string, unknown>>(
        'SELECT id, name, slug, plan, status, created_at FROM organizations WHERE id = $1',
        [orgId]
      );
      const rawOrg = res.rows[0];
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
      const res = await pgExecutor.query<Record<string, unknown>>(
        'SELECT plan, status, provider, current_period_end, seats, created_at, updated_at FROM subscriptions WHERE org_id = $1',
        [orgId]
      );
      const rawSubs = res.rows[0];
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
      const res = await pgExecutor.query<Record<string, unknown>>(
        'SELECT id, name, key_prefix, scopes, created_at, last_used_at, expires_at FROM api_keys WHERE user_id = $1',
        [userId]
      );
      keys = (res.rows || []).map((k) => ({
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
      const res = await pgExecutor.query<Record<string, unknown>>(
        'SELECT id, timestamp, event, actor_id, org_id, details FROM audit_logs WHERE actor_id = $1 ORDER BY timestamp DESC',
        [userId]
      );
      auditLogs = (res.rows || []).map((a) => ({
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
      await pgExecutor.query(
        'UPDATE users SET is_active = FALSE, deleted_at = $1, purge_due_at = $2 WHERE id = $3',
        [deletedAt.toISOString(), purgeDueAt.toISOString(), userId]
      );
      return true;
    } catch {
      return false;
    }
  }

  async revokeUserTokens(userId: string): Promise<void> {
    try {
      await pgExecutor.query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
      await pgExecutor.query('DELETE FROM auth_tokens WHERE user_id = $1', [userId]);
    } catch {}
  }

  async anonymizeUserAuditLogs(userId: string, userEmail: string): Promise<void> {
    try {
      const res = await pgExecutor.query<{ id: string; details: string }>(
        'SELECT id, details FROM audit_logs WHERE actor_id = $1',
        [userId]
      );
      for (const log of res.rows) {
        let clean = log.details;
        try {
          clean = JSON.stringify(redactPII(JSON.parse(log.details)));
        } catch {
          clean = clean.replace(userEmail, '***');
        }
        await pgExecutor.query(
          "UPDATE audit_logs SET actor_id = 'anonymized', details = $1 WHERE id = $2",
          [clean, log.id]
        );
      }
    } catch {}
  }
}
