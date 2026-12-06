import { DATABASE_URL } from '../../config/index';
import { SqliteOutboxRepository } from '../repositories/SqliteOutboxRepository';
import { PgOutboxRepository } from '../repositories/PgOutboxRepository';
import { SqliteComplianceRepository } from '../repositories/SqliteComplianceRepository';
import { PgComplianceRepository } from '../repositories/PgComplianceRepository';
import { SqliteIdempotencyStore } from '../repositories/SqliteIdempotencyStore';
import { PgIdempotencyStore } from '../repositories/PgIdempotencyStore';
import { OutboxRelay } from '../outbox/OutboxRelay';
import { createMailer, Mailer } from '../mailer';
import { createStorage } from '../storage';
import { JobQueue } from '../queue';
import { WebhookDispatcher } from '../webhooks/WebhookDispatcher';
import { webhookRepository as defaultWebhookRepo } from './workspaceModule';
import { IWebhookRepository } from '../../domain/interfaces/IWebhookRepository';
import { IComplianceRepository } from '../../domain/interfaces/IComplianceRepository';
import { IIdempotencyStore } from '../../domain/interfaces/IIdempotencyStore';
import { ProfileService } from '../../domain/services/ProfileService';

export interface SystemModule {
  outboxRepository: SqliteOutboxRepository | PgOutboxRepository;
  complianceRepository: IComplianceRepository;
  idempotencyStore: IIdempotencyStore;
  outboxRelay: OutboxRelay;
  mailer: Mailer;
  storage: ReturnType<typeof createStorage>;
  jobQueue: JobQueue;
  webhookDispatcher: WebhookDispatcher;
}

export function createSystemModule(options?: {
  isPostgres?: boolean;
  webhookRepository?: IWebhookRepository;
}): SystemModule {
  const isPostgres = options?.isPostgres ?? Boolean(DATABASE_URL);
  const outboxRepository = isPostgres
    ? new PgOutboxRepository()
    : new SqliteOutboxRepository();
  const complianceRepository = isPostgres
    ? new PgComplianceRepository()
    : new SqliteComplianceRepository();
  const idempotencyStore = isPostgres
    ? new PgIdempotencyStore()
    : new SqliteIdempotencyStore();

  const outboxRelay = new OutboxRelay(outboxRepository);
  const mailer = createMailer();
  const storage = createStorage();
  const jobQueue = new JobQueue(mailer);

  const whRepo = options?.webhookRepository ?? defaultWebhookRepo;
  const webhookDispatcher = new WebhookDispatcher(whRepo, jobQueue);
  webhookDispatcher.registerWithSystem(outboxRelay);

  return {
    outboxRepository,
    complianceRepository,
    idempotencyStore,
    outboxRelay,
    mailer,
    storage,
    jobQueue,
    webhookDispatcher,
  };
}

const defaultSystemModule = createSystemModule();
ProfileService.setDefaultComplianceRepository(defaultSystemModule.complianceRepository);

export const outboxRepository = defaultSystemModule.outboxRepository;
export const complianceRepository = defaultSystemModule.complianceRepository;
export const idempotencyStore = defaultSystemModule.idempotencyStore;
export const outboxRelay = defaultSystemModule.outboxRelay;
export const mailer = defaultSystemModule.mailer;
export const storage = defaultSystemModule.storage;
export const jobQueue = defaultSystemModule.jobQueue;
export const webhookDispatcher = defaultSystemModule.webhookDispatcher;
