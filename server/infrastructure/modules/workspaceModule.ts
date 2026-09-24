import { DATABASE_URL } from '../../config/index';
import { SqliteMembershipRepository } from '../repositories/SqliteMembershipRepository';
import { PgMembershipRepository } from '../repositories/PgMembershipRepository';
import { SqliteApiKeyRepository } from '../repositories/SqliteApiKeyRepository';
import { PgApiKeyRepository } from '../repositories/PgApiKeyRepository';
import { SqliteAuditLogRepository } from '../repositories/SqliteAuditLogRepository';
import { PgAuditLogRepository } from '../repositories/PgAuditLogRepository';
import { SqliteWebhookRepository } from '../repositories/SqliteWebhookRepository';
import { PgWebhookRepository } from '../repositories/PgWebhookRepository';

export interface WorkspaceModule {
  membershipRepository: SqliteMembershipRepository | PgMembershipRepository;
  apiKeyRepository: SqliteApiKeyRepository | PgApiKeyRepository;
  auditLogRepository: SqliteAuditLogRepository | PgAuditLogRepository;
  webhookRepository: SqliteWebhookRepository | PgWebhookRepository;
}

export function createWorkspaceModule(options?: { isPostgres?: boolean }): WorkspaceModule {
  const isPostgres = options?.isPostgres ?? Boolean(DATABASE_URL);

  const membershipRepository = isPostgres
    ? new PgMembershipRepository()
    : new SqliteMembershipRepository();

  const apiKeyRepository = isPostgres
    ? new PgApiKeyRepository()
    : new SqliteApiKeyRepository();

  const auditLogRepository = isPostgres
    ? new PgAuditLogRepository()
    : new SqliteAuditLogRepository();

  const webhookRepository = isPostgres
    ? new PgWebhookRepository()
    : new SqliteWebhookRepository();

  return {
    membershipRepository,
    apiKeyRepository,
    auditLogRepository,
    webhookRepository,
  };
}

const defaultWorkspaceModule = createWorkspaceModule();
export const membershipRepository = defaultWorkspaceModule.membershipRepository;
export const apiKeyRepository = defaultWorkspaceModule.apiKeyRepository;
export const auditLogRepository = defaultWorkspaceModule.auditLogRepository;
export const webhookRepository = defaultWorkspaceModule.webhookRepository;
