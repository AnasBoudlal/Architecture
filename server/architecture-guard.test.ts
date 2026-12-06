import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { app } from './app';
import { CORS_ORIGINS, APP_URL, PG_SSL_REJECT_UNAUTHORIZED } from './config/index';
import { normalizeSqlForPostgres } from './infrastructure/db/migratePg';

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(fullPath));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Clean Architecture Fitness Guard (H1–H4, M1–M4)', () => {
  const serverRoot = path.resolve(process.cwd(), 'server');

  it('H3: Domain layer never imports infrastructure, api, config, or framework drivers', () => {
    const domainFiles = walkTsFiles(path.join(serverRoot, 'domain'));
    const forbiddenImport =
      /from\s+['"](?:\.\.\/)+(?:infrastructure|api|config)\b|from\s+['"](?:express|better-sqlite3|pg|ioredis|bcryptjs)['"]/;

    const violations: string[] = [];
    for (const file of domainFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (forbiddenImport.test(content)) {
        violations.push(path.relative(serverRoot, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('M1: API layer never directly imports SQLite db or pgExecutor', () => {
    const apiFiles = walkTsFiles(path.join(serverRoot, 'api'));
    const forbiddenDbImport = /from\s+['"].*infrastructure\/(?:database|pg)['"]|\bdb\.prepare\(|\bpgExecutor\./;

    const violations: string[] = [];
    for (const file of apiFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (forbiddenDbImport.test(content)) {
        violations.push(path.relative(serverRoot, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('Config isolation: no direct process.env reads outside server/config/', () => {
    const allServerFiles = walkTsFiles(serverRoot).filter(
      (f) => !f.startsWith(path.join(serverRoot, 'config') + path.sep)
    );
    const violations: string[] = [];
    for (const file of allServerFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bprocess\.env\b/.test(content)) {
        violations.push(path.relative(serverRoot, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('H2 & M3: PG TLS verifies certificates by default and CORS_ORIGINS defaults to APP_URL', () => {
    expect(PG_SSL_REJECT_UNAUTHORIZED).toBe(true);
    expect(CORS_ORIGINS).toContain(APP_URL);
  });

  it('M4: normalizeSqlForPostgres translates INSERT OR IGNORE INTO with ON CONFLICT DO NOTHING', () => {
    const translated = normalizeSqlForPostgres(
      'INSERT OR IGNORE INTO users (id, email) VALUES (1, "a@b.com");'
    );
    expect(translated).toContain('INSERT INTO users (id, email) VALUES (1, "a@b.com") ON CONFLICT DO NOTHING;');
  });

  it('H4: /uploads rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/uploads/avatars/private-test.txt');
    expect(res.status).toBe(401);
  });
});
