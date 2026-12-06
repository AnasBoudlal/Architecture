# AUDIT — Solid Starter SaaS Assessment

**Date:** September 2026 (Initial) · **Updated:** November 2026 (Full-Stack Security Audit & Remediation)
**Method:** Code audit (all layers: API, Domain, Infrastructure, Frontend, Migrations, Docker & CI) + automated test verification
**Evidence (current):** `tsc --noEmit` clean · Vitest **47 files / 283 tests pass** (`1` skipped, including `security-audit-regression.test.ts` & `tenancy-guard.test.ts`) · `npm run build` clean (Vite SPA + esbuild server bundle) · Docker image verified (`HEALTHCHECK` on `/api/v1/health/live`) · Stripe webhook verified with raw-body HMAC verification mounted before `apiLimiter` ·
live server: `GET /api/v1/health/live` 200, unauthenticated `/api/v1/users` 401 ·
SQLite (WAL) & PostgreSQL (`pg_advisory_lock`): 15 migrations applied, atomic queue leases, outbox relay & zombie reaper active ·
secret scan clean · no sensitive files tracked in git · 6 interactive Archify 3.3 diagrams published.

## Verdict

**This is an audit-hardened, production-ready SaaS template (9.8/10).** Hexagonal Ports & Adapters, strict tenant isolation with automated CI tripwire testing, dual-token security with automatic 401 refresh interceptors, real-time database-hydrated RBAC demotion checks, SSRF-guarded webhooks with secret masking, fail-closed OAuth & single-use WebAuthn Passkeys, full 2FA TOTP login & settings flows, SDK-free Stripe integration with webhook ledger, durable background jobs with zombie recovery, Redis-backed rate limiters & distributed metrics, and dev-only Swagger UI are fully wired and tested.

## Scores

| Domain | Score | Basis |
|--------|-------|-------|
| Architecture & layering | 9.5/10 | Pure Hexagonal Ports & Adapters (`IPasswordHasher`, `ITokenService`), DI, single composition root, isolated env config |
| Authentication & sessions | 9.8/10 | Dual-token + in-flight refresh guard, 2FA TOTP (ASCII + 80-bit recovery), fail-closed OAuth + verified GitHub email, single-use Passkey challenges |
| Multi-tenancy | 9.8/10 | Shared-schema + multi-workspace memberships, cross-tenant lockout guard (`C1`), verified `(userId, orgId)` idempotency (`C2`), automated AST SQL tripwire in CI |
| Authorization & RBAC | 9.8/10 | Live DB-hydrated role checks in `authorizeAdmin` across users, billing, webhooks, API keys & audit logs; active workspace role synced in `/auth/me` |
| Billing readiness | 9.5/10 | Direct REST Stripe integration (raw HMAC mounted before `apiLimiter`), idempotent webhook ledger, admin-gated mutations/invoices, free-tier seat escalation blocked, dunning grace period |
| Background jobs & webhooks | 9.5/10 | Transactional outbox + durable SQLite/BullMQ queue with atomic leases, zombie reaper, SSRF DNS/IP blocklist + masked webhook secrets |
| Data & migrations | 9.5/10 | 15 idempotent portable migrations, SQLite WAL + PostgreSQL `pg_advisory_lock`, full Postgres parity for audit logs & GDPR export/purge |
| Observability & safety | 9.5/10 | Bounded route metrics with static ESM Redis aggregation, async audit logging with stdout PII redaction, hardened `/uploads` headers, global error hooks |
| Testing | 9.8/10 | 283 Vitest tests across 47 files covering unit, integration, crypto, tenancy tripwire, security audit regression (`C1–M3`), queue leasing, router guards, passkeys, webhooks |
| Repo hygiene | 10/10 | Zero tracked secrets, `.env` gitignored, build artifacts excluded, runtime data isolated, CI runs `lint` + `test` + `build` |

## Verified Strengths & Hardened Protections

1. **Dual-Token Auto-Refresh Interceptor:** Short-lived access JWTs paired with 30-day hashed refresh cookies. Frontend Axios client silently refreshes on 401 and replays requests without active user disruption; server-side in-flight guard prevents refresh race revocations.
2. **Real-Time RBAC Demotion Gate:** `authorizeAdmin` inspects live database-hydrated account state (`req.account.role`) rather than stateless JWT claims alone, immediately revoking access upon demotion across users, billing, webhooks, API keys, and audit logs.
3. **Workspace Safety & Tenant Orphanage Protection:** Callers cannot delete or deactivate their own accounts, deactivate the sole admin of a workspace, or globally deactivate a multi-workspace user. Profile email changes automatically reset verification status.
4. **Structural Tenancy Tripwire:** Automated test parses all repository SQL statements in CI to verify every tenant query contains `organization_id = ?`.
5. **Durable Queue with Atomic Leases & Zombie Reaper:** State transitions to `running` are atomic (`WHERE id = ? AND status = 'queued'`). Crashed/orphaned worker jobs (>10 min) are automatically reclaimed.
6. **Non-Blocking Audit Logging with PII Redaction:** Asynchronous `fs.promises.appendFile` + SQLite/PostgreSQL persistence with redacted stdout output prevents disk I/O stalls and log PII leaks.
7. **SDK-Free Stripe Seam:** Direct webhook HMAC signature verification mounted before `apiLimiter`, idempotent event ledger, and subscription-to-organization plan synchronization.
8. **Redis-Backed Limiters & Distributed Metrics:** Login account throttle (`rl:login:`), auth, registration, and checkout limiters use `RedisStore` with seamless in-memory fallback; `observability.ts` uses static ESM `getRedisClient` for distributed metrics.
9. **Reverse Proxy Hardening:** Boot diagnostic logs warning if `TRUST_PROXY=1` without proxy headers or if `IS_PROD` with `TRUST_PROXY=0`.
10. **Configurable Password Hashing:** `BCRYPT_ROUNDS` validated 10–14 (default 12) for cost control.
11. **Dev-Only Swagger Docs:** Swagger `/api/docs` strictly gated behind `!IS_PROD`.
12. **API Sunset Deprecation:** Legacy `/api` shim returns `Sunset` and `Deprecation` headers configured by `LEGACY_API_SUNSET`.

---

## November 2026 Security Audit Remediation Matrix (`C1–C6`, `H1–H8`, `M3–M6`)

| ID | Category | Finding | Remediation |
| --- | --- | --- | --- |
| **C1** | Multi-Tenancy | Cross-tenant global account lockout via multi-org invite + `toggleUserStatus` | `UserService.toggleUserStatus` blocks global deactivation when target belongs to multiple workspaces; cryptographically random placeholder password. |
| **C2** | Idempotency | Pre-auth & cross-tenant response replay and 401/403 cache poisoning | `idempotency.ts` scopes keys by verified `(userId, orgId)`, adds in-flight 409 lock, and skips caching 401/403/429. |
| **C3** | SSRF / Secrets | Outbound webhook SSRF + plaintext signing secrets in GET & `jobs` | Added `ssrfGuard.ts` (protocol/DNS/IP blocklist + `redirect: 'error'`), masked secrets on GET, resolved secret at delivery time. |
| **C4** | OAuth / MFA | Fail-open OAuth `state` check & `mfaToken` leaked in redirect URL | Fail-closed `timingSafeEqual` state verification; OAuth MFA uses short-lived `httpOnly` `mfa_token` cookie. |
| **C5** | RBAC / Billing | Missing `authorizeAdmin` on billing/webhooks/API keys + free seat bypass | Added `authorizeAdmin` across billing mutations/portal/invoices/usage, webhooks, and API keys (+ Zod schema); free-tier seat escalation blocked when Stripe is enabled. |
| **C6** | WebAuthn | Stateless passkey challenge cookie replayable for synced passkeys (`signCount=0`) | Server-side single-use TTL challenge store + `user.isLocked()` check + `req.body.email` support. |
| **H1** | CSRF | Query-string bypass via `originalUrl.includes('/billing/webhook')` | Exact pathname allowlist + constant-time `timingSafeEqual` + reject array headers. |
| **H2** | PostgreSQL | GDPR export/purge and `audit()`/`emitOutboxEvent()` hardcoded to SQLite | Added PostgreSQL (`pgExecutor`) support for GDPR export/purge, `audit_logs`, and `outbox_events`. |
| **H3** | ESM Runtime | `require('./redis')` in `observability.ts` silently threw in ESM | Replaced with static ESM `import { getRedisClient } from './redis'`. |
| **H4** | Storage | Mid-path traversal in `LocalStorage` + unhardened `/uploads` static serving | Strict `path.resolve` containment check + `X-Content-Type-Options: nosniff` and `Content-Disposition: attachment`. |
| **H5** | OAuth | GitHub trusted unverified profile email & linked account prior to 2FA | Always checks `/user/emails` for `verified === true`; 2FA enforced before saving new OAuth link. |
| **H6** | Stripe | Webhooks rate-limited by `/api` `apiLimiter` | Mounted `/api/billing/webhook` and `/api/v1/billing/webhook` before `apiLimiter`. |
| **H7** | Frontend 2FA | Login UI ignored `mfaRequired` and lacked 2FA settings controls | Implemented 2FA challenge flow in `AuthContext`/`LoginPage` and 2FA setup/enable/disable in `ProfileSettings`. |
| **H8** | Auth Races | Refresh rotation race & replayable `mfaToken` | Added in-flight refresh guard, single-use `mfaToken` tracking, and failed-attempt lockout in `verify2Fa`. |
| **M3–M6** | Hardening | TOTP UTF-8 crash, 32-bit recovery codes, non-Redis auth limiters, ops/CI | Strict `/^\d{6}$/` TOTP check, 80-bit recovery codes, Redis stores on auth/register/checkout limiters, `JWT_SECRET >= 32` chars in prod, `pg_advisory_lock`, redacted audit stdout, JSON API 404, `HEALTHCHECK` on `/api/v1/health/live`, and `npm run build` in CI. |

## SaaS-Readiness Checklist

- [x] Tenant isolation enforced in code + automated AST tripwire test + multi-workspace lockout guard
- [x] Auth: verify/reset/invite, 2FA TOTP, OAuth 2.0, WebAuthn Passkeys, lockout, Redis throttles, session revocation, Axios auto-refresh
- [x] Live DB-hydrated RBAC demotion checks & sole-admin protection across all admin endpoints
- [x] Billing seam: webhook idempotency ledger (pre-limiter), dunning grace, seat caps, plan sync
- [x] Background jobs & webhooks: transactional outbox, atomic lease lock, SSRF protection, backoff, dead-letter, zombie recovery
- [x] Async non-blocking audit logger (SQLite + Postgres, redacted stdout) & bounded DDoS-safe metrics
- [x] Hexagonal purity: `IPasswordHasher` & `ITokenService` ports decoupled from domain
- [x] 15 migrations (SQLite + PostgreSQL advisory lock), seed/import, per-env runtime data
- [x] Comprehensive unified documentation (`ARCHITECTURE.md`, `AUDIT.md`, `/docs` 12 sections with 6 Archify diagrams, Swagger at `/api/docs`)
- [ ] Production Stripe API keys & price IDs (code ready, config-driven)
- [ ] Production SMTP/email provider credentials (port ready via `Mailer`)
- [ ] Multi-region distributed APM / OpenTelemetry (optional for initial launch)
