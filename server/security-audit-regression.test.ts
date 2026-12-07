import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from './app';
import { db } from './infrastructure/database';
import { migrate } from './infrastructure/db/migrate';
import { AuthService } from './domain/services/AuthService';
import {
  userRepository,
  orgRepository,
  billingRepository,
  tokenStore,
  membershipRepository,
} from './infrastructure/repositories/SharedUserRepository';
import { LocalStorage } from './infrastructure/storage';
import { defaultTotpService } from './infrastructure/security/TotpService';
import { assertSafeWebhookUrl } from './infrastructure/security/ssrfGuard';

describe('Security Audit Regression Suite (C1–C6, H1, H4, M3)', () => {
  const authService = new AuthService(
    userRepository,
    orgRepository,
    billingRepository,
    tokenStore,
    undefined,
    membershipRepository
  );

  beforeAll(() => {
    migrate(db);
  });

  it('C1: blocks cross-tenant global account deactivation of a multi-workspace user', async () => {
    const victim = await authService.register('Victim Exec', `victim-${Date.now()}@example.com`, 'Password123!');
    const attacker = await authService.register('Attacker', `attacker-${Date.now()}@example.com`, 'Password123!');
    attacker.user.role = 'admin';
    await userRepository.save(attacker.user);

    // Attacker adds victim into attacker's org
    const inviteRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${attacker.tokens.access}`)
      .send({ name: 'Victim Exec', email: victim.user.email });
    expect(inviteRes.status).toBe(201);

    // Attacker tries to toggle victim's global active status -> MUST be rejected
    const toggleRes = await request(app)
      .patch(`/api/v1/users/${victim.user.id}/status`)
      .set('Authorization', `Bearer ${attacker.tokens.access}`);
    expect(toggleRes.status).toBe(400);

    // Victim remains active and authenticated
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${victim.tokens.access}`);
    expect(meRes.status).toBe(200);
  });

  it('C2: isolates Idempotency-Key per caller so unauthenticated or foreign tenants cannot replay responses', async () => {
    const adminA = await authService.register('Tenant A', `tenanta-${Date.now()}@example.com`, 'Password123!');
    adminA.user.role = 'admin';
    await userRepository.save(adminA.user);

    const idemKey = `shared-secret-key-${Date.now()}`;
    const payload = { name: 'Secret CI Key', scopes: ['read:users'] };

    const resA = await request(app)
      .post('/api/v1/api-keys')
      .set('Authorization', `Bearer ${adminA.tokens.access}`)
      .set('Idempotency-Key', idemKey)
      .send(payload);
    expect(resA.status).toBe(201);
    expect(resA.body.rawKey).toMatch(/^sk_live_/);

    // Unauthenticated attacker replays the exact same Idempotency-Key + payload -> MUST get 401, NEVER resA.body
    const unauthReplay = await request(app)
      .post('/api/v1/api-keys')
      .set('Idempotency-Key', idemKey)
      .send(payload);
    expect(unauthReplay.status).toBe(401);
    expect(unauthReplay.body.rawKey).toBeUndefined();
  });

  it('C3: blocks SSRF targets (cloud metadata, RFC1918, non-HTTP protocols) on webhooks', async () => {
    await expect(assertSafeWebhookUrl('http://169.254.169.254/latest/meta-data/')).rejects.toThrow();
    await expect(assertSafeWebhookUrl('http://10.0.0.1/internal')).rejects.toThrow();
    await expect(assertSafeWebhookUrl('http://192.168.1.1/admin')).rejects.toThrow();
    await expect(assertSafeWebhookUrl('file:///etc/passwd')).rejects.toThrow();
    await expect(assertSafeWebhookUrl('http://metadata.google.internal/computeMetadata/v1/')).rejects.toThrow();
  });

  it('C4: rejects OAuth callback when state param or oauth_state cookie is missing', async () => {
    const noCookie = await request(app)
      .get('/api/v1/auth/oauth/google/callback?code=dev_mock_google&state=some_state');
    expect(noCookie.status).toBe(400);
    expect(noCookie.body.message).toContain('Invalid OAuth state');

    const noStateParam = await request(app)
      .get('/api/v1/auth/oauth/google/callback?code=dev_mock_google')
      .set('Cookie', ['oauth_state=real_state']);
    expect(noStateParam.status).toBe(400);
    expect(noStateParam.body.message).toContain('Invalid OAuth state');
  });

  it('C5: enforces authorizeAdmin on billing seats, webhooks, and API keys', async () => {
    const regular = await authService.register('Regular User', `regular-${Date.now()}@example.com`, 'Password123!');
    // Ensure non-admin role
    regular.user.role = 'user';
    await userRepository.save(regular.user);

    const seatsRes = await request(app)
      .post('/api/v1/billing/seats')
      .set('Authorization', `Bearer ${regular.tokens.access}`)
      .send({ seats: 500 });
    expect(seatsRes.status).toBe(403);

    const webhookRes = await request(app)
      .post('/api/v1/webhooks')
      .set('Authorization', `Bearer ${regular.tokens.access}`)
      .send({ url: 'https://example.com/hook', events: ['*'] });
    expect(webhookRes.status).toBe(403);

    const apiKeyRes = await request(app)
      .post('/api/v1/api-keys')
      .set('Authorization', `Bearer ${regular.tokens.access}`)
      .send({ name: 'Sneaky Key' });
    expect(apiKeyRes.status).toBe(403);
  });

  it('C6: rejects forged or replayed passkey challenge cookies not issued by server store', async () => {
    const forgedRes = await request(app)
      .post('/api/v1/auth/passkey/login/verify')
      .set('Cookie', ['passkey_auth_challenge=attacker_forged_challenge'])
      .send({ response: { id: 'cred-1' } });
    expect(forgedRes.status).toBe(400);
    expect(forgedRes.body.message).toContain('Missing or expired passkey authentication challenge');
  });

  it('H1: prevents CSRF bypass via ?/billing/webhook query string', async () => {
    const user = await authService.register('CSRF Target', `csrf-qs-${Date.now()}@example.com`, 'Password123!');
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.user.email, password: 'Password123!' });
    const cookies = (loginRes.headers['set-cookie'] as unknown as string[]) || [];

    const bypassAttempt = await request(app)
      .post('/api/v1/workspaces?/billing/webhook')
      .set('Cookie', cookies)
      .send({ name: 'CSRF Bypass Workspace' });
    expect(bypassAttempt.status).toBe(403);
    expect(bypassAttempt.body.code).toBe('CSRF_INVALID');
  });

  it('H4: blocks mid-path traversal in LocalStorage', async () => {
    const storage = new LocalStorage('/tmp/clean-arch-test-uploads');
    await expect(storage.put('nested/../../etc/passwd', Buffer.from('x'))).rejects.toThrow(/traversal/i);
    await expect(storage.delete('a/../../../tmp/evil')).rejects.toThrow(/traversal/i);
  });

  it('M3: TotpService safely rejects multi-byte 6-char UTF-8 input without throwing RangeError', () => {
    const secret = defaultTotpService.generateSecret();
    expect(() => defaultTotpService.verifyToken(secret, 'éééééé')).not.toThrow();
    expect(defaultTotpService.verifyToken(secret, 'éééééé')).toBe(false);
    const { plain } = defaultTotpService.generateRecoveryCodes(4);
    expect(plain[0]!.replace('-', '').length).toBeGreaterThanOrEqual(20);
  });
});
