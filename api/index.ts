import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { app } from '../server/app';
import { DATABASE_URL, BCRYPT_ROUNDS } from '../server/config/index';
import { migrate } from '../server/infrastructure/db/migrate';
import { migratePg } from '../server/infrastructure/db/migratePg';
import { db } from '../server/infrastructure/database';

let bootPromise: Promise<void> | null = null;

async function seedDemoWorkspaceIfNeeded(): Promise<void> {
  const demoSlug = 'acme-demo';
  const existingOrg = db
    .prepare('SELECT id FROM organizations WHERE slug = ?')
    .get(demoSlug) as { id: string } | undefined;

  if (existingOrg) return;

  const now = new Date().toISOString();
  const orgId = crypto.randomUUID();
  db.prepare(
    'INSERT INTO organizations (id, name, slug, plan, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(orgId, 'Acme Demo Workspace', demoSlug, 'pro', now);

  db.prepare(
    'INSERT OR IGNORE INTO subscriptions (org_id, plan, status, provider, seats, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(orgId, 'pro', 'active', 'manual', 10, now, now);

  const demoUsers = [
    { name: 'Demo Admin', email: 'admin@demo.local', pass: 'Admin1234!', role: 'admin' },
    { name: 'Demo Member', email: 'member@demo.local', pass: 'Member1234!', role: 'user' },
  ] as const;

  for (const u of demoUsers) {
    const userId = crypto.randomUUID();
    const hash = await bcrypt.hash(u.pass, BCRYPT_ROUNDS);
    db.prepare(
      `INSERT INTO users (id, org_id, name, email, password, role, is_active, email_verified_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(userId, orgId, u.name, u.email, hash, u.role, now, now);

    db.prepare(
      'INSERT INTO memberships (id, user_id, org_id, role, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), userId, orgId, u.role, now);
  }
}

async function ensureBooted(): Promise<void> {
  if (!bootPromise) {
    bootPromise = (async () => {
      if (DATABASE_URL) {
        await migratePg();
      } else {
        migrate();
        await seedDemoWorkspaceIfNeeded();
      }
    })();
  }
  await bootPromise;
}

export default async function handler(req: Parameters<typeof app>[0], res: Parameters<typeof app>[1]) {
  await ensureBooted();
  return app(req, res);
}
