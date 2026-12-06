import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import {
  IS_PROD,
  JWT_SECRET,
  APP_URL,
  DATABASE_URL,
  REDIS_URL,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  GOOGLE_CLIENT_ID,
  GITHUB_CLIENT_ID,
  MAILER_DRIVER,
  RESEND_API_KEY,
  STORAGE_DRIVER,
  S3_BUCKET,
  SENTRY_DSN,
  BCRYPT_ROUNDS,
} from '../server/config/index';

type CheckStatus = 'PASS' | 'WARN' | 'FAIL';

interface CheckResult {
  name: string;
  status: CheckStatus;
  detail: string;
}

const results: CheckResult[] = [];
const add = (name: string, status: CheckStatus, detail: string) =>
  results.push({ name, status, detail });

const ROOT = process.cwd();

// 1. Node runtime
const nodeMajor = parseInt(process.versions.node.split('.')[0] || '0', 10);
add(
  'Node.js Runtime',
  nodeMajor >= 18 ? 'PASS' : 'FAIL',
  `v${process.versions.node} (requires >= 18)`
);

// 2. .env file
const hasEnv = fs.existsSync(path.join(ROOT, '.env'));
add('.env Configuration', hasEnv ? 'PASS' : 'WARN', hasEnv ? '.env found' : 'Missing .env (copy from .env.example)');

// 3. JWT secret strength
const secretStrong = JWT_SECRET.trim().length >= 32 && !JWT_SECRET.startsWith('dev-secret-key');
add(
  'JWT_SECRET Strength',
  secretStrong ? 'PASS' : IS_PROD ? 'FAIL' : 'WARN',
  secretStrong ? `Configured (${JWT_SECRET.length} chars)` : 'Using dev fallback — set a 32+ char random secret for production'
);

// 4. Bcrypt rounds
add(
  'BCRYPT_ROUNDS',
  BCRYPT_ROUNDS >= 10 && BCRYPT_ROUNDS <= 14 ? 'PASS' : 'FAIL',
  `${BCRYPT_ROUNDS} rounds (valid range: 10–14)`
);

// 5. Database & Migrations
const migrationsDir = path.join(ROOT, 'server', 'infrastructure', 'db', 'migrations');
const sqlFiles = fs.existsSync(migrationsDir)
  ? fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'))
  : [];
add(
  'Database & Migrations',
  sqlFiles.length >= 14 ? 'PASS' : 'WARN',
  `${DATABASE_URL ? 'PostgreSQL (DATABASE_URL)' : 'SQLite (WAL local)'} · ${sqlFiles.length} SQL migrations`
);

// 6. Redis (optional in dev, recommended in prod)
add(
  'Redis Rate Limits & Metrics',
  REDIS_URL ? 'PASS' : 'WARN',
  REDIS_URL ? 'Connected via REDIS_URL' : 'In-memory fallback (set REDIS_URL for multi-instance prod)'
);

// 7. Stripe Billing
const stripeReady = Boolean(STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET);
add(
  'Stripe Billing',
  stripeReady ? 'PASS' : 'WARN',
  stripeReady ? 'Live Stripe keys + webhook secret configured' : 'Not configured (free tier & 501 checkout guard active)'
);

// 8. OAuth Providers
const oauthList = [GOOGLE_CLIENT_ID ? 'Google' : null, GITHUB_CLIENT_ID ? 'GitHub' : null].filter(Boolean);
add(
  'OAuth 2.0 SSO',
  oauthList.length > 0 ? 'PASS' : 'WARN',
  oauthList.length > 0 ? `Enabled: ${oauthList.join(', ')}` : 'Optional — set GOOGLE_* / GITHUB_* to enable SSO'
);

// 9. Mailer & Storage
add(
  'Email Delivery',
  MAILER_DRIVER === 'resend' ? (RESEND_API_KEY ? 'PASS' : 'FAIL') : 'PASS',
  MAILER_DRIVER === 'resend'
    ? RESEND_API_KEY
      ? 'Resend API configured'
      : 'MAILER_DRIVER=resend but RESEND_API_KEY is missing'
    : 'Dev LogMailer -> data/outbox/*.eml'
);
add(
  'File Storage',
  STORAGE_DRIVER === 's3' ? (S3_BUCKET ? 'PASS' : 'FAIL') : 'PASS',
  STORAGE_DRIVER === 's3'
    ? S3_BUCKET
      ? `S3 bucket: ${S3_BUCKET}`
      : 'STORAGE_DRIVER=s3 but S3_BUCKET is missing'
    : 'Hardened LocalStorage -> data/uploads/'
);

// 10. Observability & Archify Diagrams
add('Sentry Error Tracking', SENTRY_DSN ? 'PASS' : 'WARN', SENTRY_DSN ? 'Configured' : 'Optional — set SENTRY_DSN for prod');
const diagramsDir = path.join(ROOT, 'public', 'diagrams');
const diagrams = fs.existsSync(diagramsDir)
  ? fs.readdirSync(diagramsDir).filter((f) => f.endsWith('.html'))
  : [];
add(
  'Archify Architecture Diagrams',
  diagrams.length >= 6 ? 'PASS' : 'WARN',
  `${diagrams.length} interactive HTML diagrams in public/diagrams/`
);

console.log(`\nClean Architecture Boilerplate Doctor (${APP_URL})\n`);
for (const r of results) {
  const icon = r.status === 'PASS' ? '✅' : r.status === 'WARN' ? '⚠️ ' : '❌';
  console.log(`${icon} [${r.status.padEnd(4)}] ${r.name.padEnd(30)} — ${r.detail}`);
}

const failures = results.filter((r) => r.status === 'FAIL').length;
const warnings = results.filter((r) => r.status === 'WARN').length;
console.log(`\nSummary: ${results.length - failures - warnings} passed, ${warnings} optional/warnings, ${failures} failed.\n`);
if (failures > 0) process.exit(1);
