import { DATABASE_URL } from '../../config/index';

/**
 * Infrastructure composition root (singletons & backward-compatibility facade).
 *
 * ARCHITECTURE: routes import ADAPTERS from here or directly from `server/infrastructure/modules/`
 * — never `database.ts`, drivers, or providers directly. Swapping stores (SQLite -> Postgres) means
 * implementing the same domain ports and changing configuration only; domain and API layers stay untouched.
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

