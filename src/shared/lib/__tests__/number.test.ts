import { describe, expect, it } from 'vitest';

import { parseDecimalInput, parseHeightCm, parseWeightKg, roundTo } from '@/shared/lib/number';

describe('parseDecimalInput', () => {
  it('accepts dot and comma decimals', () => {
    expect(parseDecimalInput('62.5')).toBe(62.5);
    expect(parseDecimalInput('62,5')).toBe(62.5);
    expect(parseDecimalInput(' 70 ')).toBe(70);
  });

  it('rejects malformed numbers', () => {
    expect(parseDecimalInput('')).toBeNull();
    expect(parseDecimalInput('abc')).toBeNull();
    expect(parseDecimalInput('1.2.3')).toBeNull();
    expect(parseDecimalInput('-5')).toBeNull();
    expect(parseDecimalInput('12,345')).toBeNull();
  });
});

describe('body limits', () => {
  it('enforces the weight range', () => {
    expect(parseWeightKg('20')).toBe(20);
    expect(parseWeightKg('500')).toBe(500);
    expect(parseWeightKg('19.9')).toBeNull();
    expect(parseWeightKg('500.1')).toBeNull();
  });

  it('enforces the height range', () => {
    expect(parseHeightCm('50')).toBe(50);
    expect(parseHeightCm('250')).toBe(250);
    expect(parseHeightCm('49')).toBeNull();
    expect(parseHeightCm('251')).toBeNull();
  });
});

describe('roundTo', () => {
  it('rounds to the requested decimals', () => {
    expect(roundTo(70.456, 1)).toBe(70.5);
    expect(roundTo(70.44, 1)).toBe(70.4);
  });
});
