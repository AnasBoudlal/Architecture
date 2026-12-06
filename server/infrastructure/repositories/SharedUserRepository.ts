import { DATABASE_URL } from '../../config/index';
import { AuthService } from '../../domain/services/AuthService';
import { ProfileService } from '../../domain/services/ProfileService';
import { userRepository, tokenStore, twoFactorRepository, totpService } from '../modules/authModule';
import { orgRepository, billingRepository } from '../modules/billingModule';
import { membershipRepository } from '../modules/workspaceModule';
import { complianceRepository, jobQueue } from '../modules/systemModule';

/**
 * Infrastructure composition root (singletons & backward-compatibility facade).
 *
 * ARCHITECTURE: routes import ADAPTERS & wired services from here or directly
 * from `server/infrastructure/modules/` — never `database.ts`, drivers, or
 * providers directly. Swapping stores (SQLite -> Postgres) means implementing
 * the same domain ports and changing configuration only; domain and API layers
 * stay untouched.
 *
 * NOTE on runtime switching: If `DATABASE_URL` is set in configuration,
 * all repositories automatically switch to PostgreSQL adapters (`Pg*`).
 * When `DATABASE_URL` is unset, the system uses SQLite adapters (`Sqlite*`).
 */
export const isPostgresActive = Boolean(DATABASE_URL);

// Modular singletons & factories
export * from '../modules/authModule';
export * from '../modules/billingModule';
export * from '../modules/workspaceModule';
export * from '../modules/systemModule';

// Unified fully-wired domain services shared across routes (eliminates duplicate partial wiring)
export const sharedAuthService = new AuthService(
  userRepository,
  orgRepository,
  billingRepository,
  tokenStore,
  undefined,
  membershipRepository,
  twoFactorRepository,
  totpService
);

export const sharedProfileService = new ProfileService(
  userRepository,
  tokenStore,
  jobQueue,
  complianceRepository
);
