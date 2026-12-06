import { describe, expect, it } from 'vitest';

import {
  calculateAge,
  isAdult,
  isValidTimeZone,
  parseBirthDate,
  parseIsoDate,
  splitIsoDate,
} from '@/shared/lib/date';

describe('parseBirthDate', () => {
  it('builds a valid ISO date', () => {
    expect(parseBirthDate('14', '3', '2001')).toBe('2001-03-14');
    expect(parseBirthDate('1', '12', '1999')).toBe('1999-12-01');
  });

  it('rejects impossible dates', () => {
    expect(parseBirthDate('31', '2', '2001')).toBeNull();
    expect(parseBirthDate('14', '13', '2001')).toBeNull();
    expect(parseBirthDate('14', '3', '1899')).toBeNull();
  });

  it('rejects future dates', () => {
    expect(parseBirthDate('1', '1', '2999')).toBeNull();
  });
});

describe('age gate', () => {
  it('calculates age on the birthday boundary', () => {
    const today = new Date('2026-12-06T12:00:00Z');
    expect(calculateAge('2008-12-06', today)).toBe(18);
    expect(calculateAge('2008-12-07', today)).toBe(17);
    expect(isAdult('2008-12-06', today)).toBe(true);
    expect(isAdult('2008-12-07', today)).toBe(false);
  });
});

describe('date helpers', () => {
  it('parses ISO dates', () => {
    expect(parseIsoDate('2026-12-06')?.toISOString()).toBe('2026-12-06T00:00:00.000Z');
    expect(parseIsoDate('2026-02-30')).toBeNull();
  });

  it('splits ISO dates for the onboarding fields', () => {
    expect(splitIsoDate('2001-03-14')).toEqual({ day: '14', month: '03', year: '2001' });
    expect(splitIsoDate(null)).toEqual({ day: '', month: '', year: '' });
  });

  it('validates IANA timezones', () => {
    expect(isValidTimeZone('Asia/Jakarta')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });
});
