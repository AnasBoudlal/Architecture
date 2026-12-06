import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { IS_PROD, DATABASE_URL } from '../server/config/index';

if (IS_PROD) {
  console.error('[db:reset] Refusing to reset database in production mode!');
  process.exit(1);
}

if (DATABASE_URL) {
  console.error('[db:reset] DATABASE_URL is set — db:reset only operates on local SQLite data/app.db.');
  process.exit(1);
}

const dataDir = path.resolve(process.cwd(), 'data');
for (const suffix of ['', '-wal', '-shm']) {
  const target = path.join(dataDir, `app.db${suffix}`);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
    console.log(`[db:reset] Removed ${path.relative(process.cwd(), target)}`);
  }
}

console.log('[db:reset] Re-migrating and seeding local database...');
execSync('npx tsx scripts/seed.ts', { stdio: 'inherit' });
