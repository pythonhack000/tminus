import { describe, expect, it } from 'vitest';
import { loginBody, loginKey, loginMessage, sameEmail } from './login';

describe('sign-in code', () => {
  it('matches the owner address regardless of case and spaces', () => {
    expect(sameEmail('  Owner@Example.com ', 'owner@example.com')).toBe(true);
  });

  it('rejects any other address', () => {
    expect(sameEmail('owner@example.co', 'owner@example.com')).toBe(false);
    expect(sameEmail('', 'owner@example.com')).toBe(false);
  });

  it('gives two requests in the same minute the same ledger key', () => {
    const a = loginKey(new Date('2026-12-08T10:00:05Z'));
    expect(loginKey(new Date('2026-12-08T10:00:59Z'))).toBe(a);
    expect(loginKey(new Date('2026-12-08T10:01:00Z'))).not.toBe(a);
  });

  it('puts the code in the message', () => {
    expect(loginMessage('482913')).toContain('482913');
  });

  it('needs an email in the body', () => {
    expect(loginBody.safeParse({}).success).toBe(false);
    expect(loginBody.safeParse({ email: 'a@b.c' }).success).toBe(true);
  });
});
