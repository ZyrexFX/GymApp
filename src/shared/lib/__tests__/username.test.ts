import { describe, expect, it } from 'vitest';

import { isValidUsername, normalizeUsername, suggestUsername } from '@/shared/lib/username';

describe('username rules', () => {
  it('normalizes to lowercase', () => {
    expect(normalizeUsername('  Dev_A  ')).toBe('dev_a');
  });

  it('accepts 3-20 lowercase characters', () => {
    expect(isValidUsername('dev_a')).toBe(true);
    expect(isValidUsername('abc')).toBe(true);
    expect(isValidUsername('a'.repeat(20))).toBe(true);
  });

  it('rejects invalid usernames', () => {
    expect(isValidUsername('ab')).toBe(false);
    expect(isValidUsername('a'.repeat(21))).toBe(false);
    expect(isValidUsername('Dev A')).toBe(false);
    expect(isValidUsername('dev-a')).toBe(false);
  });

  it('suggests a username from the email local part', () => {
    expect(suggestUsername('Felix.Ferlians@example.com')).toBe('felix_ferlians');
    expect(suggestUsername('a@b.com')).toBe('athlete');
  });
});
