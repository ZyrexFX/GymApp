import { describe, expect, it } from 'vitest';

import { resources } from '@/shared/i18n/resources';
import type { TranslationTree, TranslationValue } from '@/shared/i18n/types';

type Shape = {
  strings: string[];
  arrays: { key: string; length: number }[];
};

function describeTree(tree: TranslationTree, prefix = ''): Shape {
  const strings: string[] = [];
  const arrays: { key: string; length: number }[] = [];

  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    collect(value, path, strings, arrays);
  }

  return { strings: strings.sort(), arrays };
}

function collect(
  value: TranslationValue,
  path: string,
  strings: string[],
  arrays: { key: string; length: number }[],
) {
  if (typeof value === 'string') {
    strings.push(path);
    return;
  }

  if (Array.isArray(value)) {
    arrays.push({ key: path, length: value.length });
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    collect(child, `${path}.${key}`, strings, arrays);
  }
}

describe('translation parity', () => {
  it('has the same keys in id and en', () => {
    const indonesian = describeTree(resources.id as TranslationTree);
    const english = describeTree(resources.en as TranslationTree);

    expect(indonesian.strings).toEqual(english.strings);
    expect(indonesian.arrays).toEqual(english.arrays);
  });

  it('never leaves an empty string', () => {
    for (const locale of ['id', 'en'] as const) {
      const shape = describeTree(resources[locale] as TranslationTree);
      expect(shape.strings.length).toBeGreaterThan(0);

      for (const key of shape.strings) {
        const parts = key.split('.');
        let node: TranslationValue = resources[locale] as TranslationTree;
        for (const part of parts) {
          if (typeof node === 'string' || Array.isArray(node)) break;
          node = node[part];
        }
        expect(typeof node === 'string' ? node.trim().length : 0, key).toBeGreaterThan(0);
      }
    }
  });
});
