# Clean Architecture — Production SaaS Boilerplate

Clean Architecture is a production-hardened, full-stack multi-tenant SaaS boilerplate built with React 19, TypeScript, Express, Vaso Liquid Glass UI, and strict Clean Architecture / DDD boundaries.

## What's inside

- **Strict Layers**: Domain, Infra, and API are completely isolated.
- **DDD**: Business rules live inside domain entities.
- **DI**: Dependency injection used throughout the backend.
- **Multi-tenant SaaS core**: Organizations, org-scoped data, invite flows.
- **Sessions done right**: short-lived access JWT + rotating hashed refresh tokens with theft detection.
- **Durable background jobs**: SQLite queue with retries for emails (verify/reset/invite).
- **Billing seam**: subscription-per-org + plan-gate middleware, Stripe-ready.
- **User CRUD**: A working demo from React to the DB.
- **Role-Based Access Control**: First user is admin, subsequent users are regular users. Admin-only endpoints protected.
- **Enhanced Security**: Helmet (CSP), CORS with allowlist, rate limiting, account lockout, JWT required at startup in prod.
- **Type-safe**: Zod for validation on both ends, strict TypeScript mode.
- **Modern UI & Bilingual Docs**: React 19, Tailwind 4, Vaso Liquid Glass UI, TanStack Query, and unified bilingual (`FR` + Arabic `RTL`) documentation at `/docs` with 6 interactive Archify 3.3 diagrams.
- **Boilerplate CLI Tools**: `npm run doctor`, `npm run seed`, `npm run db:reset`, `npm run gen:feature`, and `npm run tunnel`.
- **Tested**: 289 tests across 48 test suites (domain services, middleware, architecture & tenancy tripwires, dual SQLite/Postgres adapters, billing, router, security regression, passkeys, webhooks). Full map in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Enterprise Architecture Blueprint

This template was built specifically to answer the need for a strict, production-ready enterprise architecture. 

**👉 Please read [ARCHITECTURE.md](./ARCHITECTURE.md) for the complete architectural blueprint, including:**
*   Complete folder tree for backend and frontend.
*   Sample code snippets per layer.
*   Clear explanation of responsibility of each folder.
*   Communication flow diagram.
*   Best practices, scalability, and microservices evolution.

## Key Patterns

*   **Dependency Injection**: Services receive repositories via constructor injection.
*   **Repository Pattern**: Decouples domain logic from data access.
*   **DTOs (Data Transfer Objects)**: Zod is used to validate incoming requests and define response shapes, preventing over-posting.
*   **Feature-Based Frontend**: React components, hooks, and API calls are grouped by feature (e.g., `src/features/users`).
*   **Shared Repository**: Single source of truth for data access (prevents data isolation bugs).
*   **Role-Based Access Control**: Hierarchical access control with admin/user roles.

## Security Features

- **JWT**: Secret is required in production (fail-closed at boot)
- **Sessions**: 15-min access token + rotating refresh tokens; reuse triggers chain revocation
- **Verify/Reset/Invite**: Single-use hashed email tokens; enumeration-safe responses
- **Password Hashing**: `BCRYPT_ROUNDS` configurable (default: 12, validated range 10–14)
- **Rate Limiting**: 100 req/15m per IP + account login throttle (10 req/15m per normalized email) via Redis (`rl:login:`) with in-memory Map fallback
- **Proxy Hardening**: Express `trust proxy` diagnostic at boot warning if unconfigured in production (`[config] trust proxy=X redis=Y`)
- **API Versioning & Sunset**: Default `/api/v1`, legacy `/api` shim sunset headers (`Sunset`, `Deprecation`, `Warning`) governed by `LEGACY_API_SUNSET`
- **CORS**: Configurable allowlist via `CORS_ORIGIN` environment variable
- **CSP**: Content Security Policy enabled in production
- **Helmet**: Security headers middleware
- **Role Protection**: Admin-only middleware protects sensitive endpoints

## API Documentation

Swagger UI is available at `/api/docs` (dev-only; disabled in production via `!IS_PROD` in `server/app.ts`).

## Database

SQLite via `better-sqlite3` (`data/app.db`), with idempotent SQL migrations in `server/infrastructure/db/migrations/` that run at boot. Swap in Postgres by implementing the domain ports (see `PgUserRepository` and `PgBillingRepository`) — no service changes needed.

## Running Locally

To run this project on your local machine:

### Prerequisites
*   Node.js (v18 or higher)
*   npm (v9 or higher)

### Installation

1.  **Clone the repository**:
    ```bash
    git clone <repository-url>
    cd <project-directory>
    ```

2.  **Install dependencies**:
    ```bash
    npm install
    ```

3.  **Environment Setup**:
    ```bash
    cp .env.example .env
    ```
    A default `.env` file is included with development settings. For production, ensure `JWT_SECRET` is set to a strong random value.

4.  **Ensure port 40001 is available** (default; override with `PORT`).

### Running the Application

1.  **Start the Development Server**:
    This runs both the Backend (Express) and Frontend (Vite) concurrently.
    ```bash
    npm run dev
    ```

2.  **Access the App**:
    *   Frontend: `http://localhost:40001`
    *   API Docs: `http://localhost:40001/api/docs` (development only)

### Building for Production

1.  **Build the project**:
    ```bash
    npm run build
    ```

2.  **Start the production server**:
    ```bash
    npm start
    ```

### Testing

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage
```

## Project Stats

- **289 tests passing across 48 test suites** (architecture guard, tenancy guard, security audit regression, services, middleware, adapters, billing, router, passkeys, webhooks)
- **Strict TypeScript** with full type safety
- **Lint passing** with no errors
- **New here?** AI agents: read [SAAS_KICKOFF.md](./SAAS_KICKOFF.md) first. Humans: [SAAS_SCENARIO.md](./SAAS_SCENARIO.md) walks a full SaaS build on this base.

---

Architected by **Yahia Naim**.

- [Dev.to](https://dev.to/yahyanaim)
- [X (Twitter)](https://x.com/yahya_naim)
- [Instagram](https://www.instagram.com/yahia_naiiiim/)
- [Facebook](https://www.facebook.com/yaaahya.naim/)
