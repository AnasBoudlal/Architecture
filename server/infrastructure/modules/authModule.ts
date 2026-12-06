import { DATABASE_URL, IS_TEST } from '../../config/index';
import { SqliteUserRepository } from '../repositories/SqliteUserRepository';
import { PgUserRepository } from '../repositories/PgUserRepository';
import { SqliteTokenStore } from '../repositories/SqliteTokenStore';
import { PgTokenStore } from '../repositories/PgTokenStore';
import { SqliteTwoFactorRepository } from '../repositories/SqliteTwoFactorRepository';
import { PgTwoFactorRepository } from '../repositories/PgTwoFactorRepository';
import { SqliteOAuthAccountRepository } from '../repositories/SqliteOAuthAccountRepository';
import { PgOAuthAccountRepository } from '../repositories/PgOAuthAccountRepository';
import { SqlitePasskeyRepository } from '../repositories/SqlitePasskeyRepository';
import { PgPasskeyRepository } from '../repositories/PgPasskeyRepository';
import { defaultTotpService } from '../security/TotpService';
import { defaultPasswordHasher } from '../security/BcryptPasswordHasher';
import { defaultTokenService } from '../security/JwtTokenService';
import { User } from '../../domain/entities/User';
import { AuthService } from '../../domain/services/AuthService';
import { OAuthService } from '../../domain/services/OAuthService';
import { audit } from '../audit';

// Initialize default domain ports in composition root
User.setDefaultHasher(defaultPasswordHasher);
AuthService.setDefaultTokenService(defaultTokenService);
OAuthService.setDefaultAuditLogger(audit);
OAuthService.setDefaultAllowDevMock(IS_TEST);

export const passwordHasher = defaultPasswordHasher;
export const tokenService = defaultTokenService;
export const totpService = defaultTotpService;

export interface AuthModule {
  userRepository: SqliteUserRepository | PgUserRepository;
  tokenStore: SqliteTokenStore | PgTokenStore;
  twoFactorRepository: SqliteTwoFactorRepository | PgTwoFactorRepository;
  totpService: typeof defaultTotpService;
  oauthAccountRepository: SqliteOAuthAccountRepository | PgOAuthAccountRepository;
  passkeyRepository: SqlitePasskeyRepository | PgPasskeyRepository;
  passwordHasher: typeof defaultPasswordHasher;
  tokenService: typeof defaultTokenService;
}

export function createAuthModule(options?: { isPostgres?: boolean }): AuthModule {
  const isPostgres = options?.isPostgres ?? Boolean(DATABASE_URL);

  const userRepository = isPostgres ? new PgUserRepository() : new SqliteUserRepository();
  const tokenStore = isPostgres ? new PgTokenStore() : new SqliteTokenStore();
  const twoFactorRepository = isPostgres ? new PgTwoFactorRepository() : new SqliteTwoFactorRepository();
  const oauthAccountRepository = isPostgres ? new PgOAuthAccountRepository() : new SqliteOAuthAccountRepository();
  const passkeyRepository = isPostgres ? new PgPasskeyRepository() : new SqlitePasskeyRepository();

  return {
    userRepository,
    tokenStore,
    twoFactorRepository,
    totpService: defaultTotpService,
    oauthAccountRepository,
    passkeyRepository,
    passwordHasher: defaultPasswordHasher,
    tokenService: defaultTokenService,
  };
}

const defaultAuthModule = createAuthModule();
export const userRepository = defaultAuthModule.userRepository;
export const tokenStore = defaultAuthModule.tokenStore;
export const twoFactorRepository = defaultAuthModule.twoFactorRepository;
export const oauthAccountRepository = defaultAuthModule.oauthAccountRepository;
export const passkeyRepository = defaultAuthModule.passkeyRepository;
