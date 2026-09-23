import { describe, it, expect, vi } from 'vitest';
import { BcryptPasswordHasher } from './BcryptPasswordHasher';

describe('BcryptPasswordHasher', () => {
  it('defaults salt rounds to 12 when BCRYPT_ROUNDS is unset', () => {
    const original = process.env.BCRYPT_ROUNDS;
    delete process.env.BCRYPT_ROUNDS;
    try {
      const hasher = new BcryptPasswordHasher();
      expect((hasher as any).saltRounds).toBe(12);
    } finally {
      process.env.BCRYPT_ROUNDS = original;
    }
  });

  it('reads BCRYPT_ROUNDS from process.env if provided', () => {
    const original = process.env.BCRYPT_ROUNDS;
    process.env.BCRYPT_ROUNDS = '13';
    try {
      const hasher = new BcryptPasswordHasher();
      expect((hasher as any).saltRounds).toBe(13);
    } finally {
      process.env.BCRYPT_ROUNDS = original;
    }
  });

  it('accepts salt rounds between 10 and 14 inclusive', () => {
    expect(() => new BcryptPasswordHasher(10)).not.toThrow();
    expect(() => new BcryptPasswordHasher(12)).not.toThrow();
    expect(() => new BcryptPasswordHasher(14)).not.toThrow();
  });

  it('rejects salt rounds below 10 or above 14', () => {
    expect(() => new BcryptPasswordHasher(9)).toThrow(/Invalid BCRYPT_ROUNDS/);
    expect(() => new BcryptPasswordHasher(15)).toThrow(/Invalid BCRYPT_ROUNDS/);
    expect(() => new BcryptPasswordHasher(NaN)).toThrow(/Invalid BCRYPT_ROUNDS/);
  });

  it('hashes and compares passwords successfully', async () => {
    const hasher = new BcryptPasswordHasher(10);
    const hash = await hasher.hash('SecurePassword123!');
    expect(hash).toBeDefined();
    expect(hash.startsWith('$2')).toBe(true);

    const matches = await hasher.compare('SecurePassword123!', hash);
    expect(matches).toBe(true);

    const wrong = await hasher.compare('WrongPassword!', hash);
    expect(wrong).toBe(false);
  });
});
