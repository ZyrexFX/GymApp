import { describe, expect, it } from 'vitest';

import { iconDefinitions } from './icon-data';

describe('icon registry', () => {
  it('keeps the native viewBox of the Protein currency asset', () => {
    expect(iconDefinitions['currency-protein-sm'].viewBox).toBe('0 0 64 64');
  });
});
