import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { migrate } from '../server/infrastructure/db/migrate';
import { db } from '../server/infrastructure/database';
import { BCRYPT_ROUNDS } from '../server/config/index';

const DEMO_ORG_SLUG = 'acme-demo';
const DEMO_ADMIN_EMAIL = 'admin@demo.local';
const DEMO_ADMIN_PASS = 'Admin1234!';
const DEMO_MEMBER_EMAIL = 'member@demo.local';
const DEMO_MEMBER_PASS = 'Member1234!';

async function seed() {
  migrate();
  const now = new Date().toISOString();

  // 1. Ensure Demo Organization exists
  let org = db.prepare('SELECT id, name, slug FROM organizations WHERE slug = ?').get(DEMO_ORG_SLUG) as
    | { id: string; name: string; slug: string }
    | undefined;

  if (!org) {
    const orgId = crypto.randomUUID();
    db.prepare(
      'INSERT INTO organizations (id, name, slug, plan, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(orgId, 'Acme Demo Workspace', DEMO_ORG_SLUG, 'pro', now);

    org = { id: orgId, name: 'Acme Demo Workspace', slug: DEMO_ORG_SLUG };
    console.log(`[seed] Created workspace: ${org.name} (/${org.slug}, pro plan, 10 seats)`);
  } else {
    console.log(`[seed] Workspace already exists: ${org.name} (/${org.slug})`);
  }

  // Always ensure the subscription row exists for the demo workspace (idempotent)
  db.prepare(
    'INSERT OR IGNORE INTO subscriptions (org_id, plan, status, provider, seats, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(org.id, 'pro', 'active', 'manual', 10, now, now);

  // 2. Ensure Demo Admin & Demo Member exist
  const usersToSeed = [
    { name: 'Demo Admin', email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASS, role: 'admin' as const },
    { name: 'Demo Member', email: DEMO_MEMBER_EMAIL, password: DEMO_MEMBER_PASS, role: 'user' as const },
  ];

  for (const spec of usersToSeed) {
    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(spec.email) as
      | { id: string }
      | undefined;

    let userId: string;
    if (!existing) {
      userId = crypto.randomUUID();
      const hash = await bcrypt.hash(spec.password, BCRYPT_ROUNDS);
      db.prepare(
        `INSERT INTO users (id, org_id, name, email, password, role, is_active, email_verified_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).run(userId, org.id, spec.name, spec.email, hash, spec.role, now, now);
      console.log(`[seed] Created ${spec.role}: ${spec.email}`);
    } else {
      userId = existing.id;
      console.log(`[seed] User already exists: ${spec.email}`);
    }

    const membership = db
      .prepare('SELECT id FROM memberships WHERE user_id = ? AND org_id = ?')
      .get(userId, org.id);
    if (!membership) {
      db.prepare(
        'INSERT INTO memberships (id, user_id, org_id, role, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), userId, org.id, spec.role, now);
    }
  }

  console.log('\n=== Boilerplate Demo Credentials ===');
  console.log(`Admin  : ${DEMO_ADMIN_EMAIL}  /  ${DEMO_ADMIN_PASS}`);
  console.log(`Member : ${DEMO_MEMBER_EMAIL} /  ${DEMO_MEMBER_PASS}`);
  console.log('====================================\n');
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
