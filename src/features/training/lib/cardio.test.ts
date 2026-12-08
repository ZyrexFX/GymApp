import { describe, expect, it } from 'vitest';

import {
  parseCardioDistance,
  parseCardioMinutes,
  parseCardioType,
  validateCardioForm,
} from '@/features/training/lib/cardio';

describe('parseCardioMinutes', () => {
  it('accepts whole minutes between 1 and 1440', () => {
    expect(parseCardioMinutes('1')).toBe(1);
    expect(parseCardioMinutes('45')).toBe(45);
    expect(parseCardioMinutes(' 30 ')).toBe(30);
    expect(parseCardioMinutes('1440')).toBe(1440);
  });

  it('rejects zero, fractions, out-of-range values, and text', () => {
    expect(parseCardioMinutes('0')).toBeNull();
    expect(parseCardioMinutes('1441')).toBeNull();
    expect(parseCardioMinutes('1.5')).toBeNull();
    expect(parseCardioMinutes('')).toBeNull();
    expect(parseCardioMinutes('abc')).toBeNull();
    expect(parseCardioMinutes('-10')).toBeNull();
  });
});

describe('parseCardioDistance', () => {
  it('treats an empty value as "not tracked"', () => {
    expect(parseCardioDistance('')).toEqual({ ok: true, value: null });
    expect(parseCardioDistance('   ')).toEqual({ ok: true, value: null });
  });

  it('accepts comma or dot decimals up to 1000 km', () => {
    expect(parseCardioDistance('7,5')).toEqual({ ok: true, value: 7.5 });
    expect(parseCardioDistance('7.50')).toEqual({ ok: true, value: 7.5 });
    expect(parseCardioDistance('0')).toEqual({ ok: true, value: 0 });
    expect(parseCardioDistance('1000')).toEqual({ ok: true, value: 1000 });
  });

  it('rejects negative, too large, and malformed distances', () => {
    expect(parseCardioDistance('-1')).toEqual({ ok: false, value: null });
    expect(parseCardioDistance('1000.01')).toEqual({ ok: false, value: null });
    expect(parseCardioDistance('abc')).toEqual({ ok: false, value: null });
    expect(parseCardioDistance('7,555')).toEqual({ ok: false, value: null });
  });
});

describe('parseCardioType', () => {
  it('accepts known types only', () => {
    expect(parseCardioType('run')).toBe('run');
    expect(parseCardioType('other')).toBe('other');
    expect(parseCardioType('boxing')).toBeNull();
    expect(parseCardioType(null)).toBeNull();
  });
});

describe('validateCardioForm', () => {
  it('returns minutes and an optional distance', () => {
    expect(validateCardioForm({ minutes: '45', distance: '7,5' })).toEqual({
      values: { minutes: 45, distanceKm: 7.5 },
      error: null,
    });
    expect(validateCardioForm({ minutes: '20', distance: '' })).toEqual({
      values: { minutes: 20, distanceKm: null },
      error: null,
    });
  });

  it('reports the first invalid field', () => {
    expect(validateCardioForm({ minutes: '0', distance: 'abc' })).toEqual({
      values: null,
      error: 'invalid_minutes',
    });
    expect(validateCardioForm({ minutes: '30', distance: 'abc' })).toEqual({
      values: null,
      error: 'invalid_distance',
    });
  });
});
