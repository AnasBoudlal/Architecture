import { DATABASE_URL } from '../../config/index';
import { SqliteBillingRepository } from '../repositories/SqliteBillingRepository';
import { PgBillingRepository } from '../repositories/PgBillingRepository';

export interface BillingModule {
  billingRepository: SqliteBillingRepository | PgBillingRepository;
  orgRepository: SqliteBillingRepository | PgBillingRepository;
  subscriptionRepository: SqliteBillingRepository | PgBillingRepository;
}

export function createBillingModule(options?: { isPostgres?: boolean }): BillingModule {
  const isPostgres = options?.isPostgres ?? Boolean(DATABASE_URL);
  const billingRepository = isPostgres
    ? new PgBillingRepository()
    : new SqliteBillingRepository();

  return {
    billingRepository,
    orgRepository: billingRepository,
    subscriptionRepository: billingRepository,
  };
}

const defaultBillingModule = createBillingModule();
export const billingRepository = defaultBillingModule.billingRepository;
export const orgRepository = defaultBillingModule.orgRepository;
export const subscriptionRepository = defaultBillingModule.subscriptionRepository;
