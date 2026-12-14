import { describe, expect, it } from 'vitest';

import { nextFocusIndex } from './dialogFocus';

describe('nextFocusIndex', () => {
  it('moves forward and wraps', () => {
    expect(nextFocusIndex(0, 3, false)).toBe(1);
    expect(nextFocusIndex(2, 3, false)).toBe(0);
  });

  it('moves backward and wraps', () => {
    expect(nextFocusIndex(0, 3, true)).toBe(2);
    expect(nextFocusIndex(1, 3, true)).toBe(0);
  });

  it('handles an empty focus list', () => {
    expect(nextFocusIndex(0, 0, false)).toBe(-1);
  });

  it('enters the list when focus started outside it', () => {
    expect(nextFocusIndex(-1, 3, false)).toBe(0);
    expect(nextFocusIndex(-1, 3, true)).toBe(2);
  });
});
