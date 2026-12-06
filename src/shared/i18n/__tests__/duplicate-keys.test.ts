/// <reference types="vite/client" />

import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('/src/**/i18n/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/**
 * JSON.parse silently keeps the last value when a key appears twice, so a
 * duplicate translation key hides every earlier string. This scanner reports
 * the full path of each duplicate instead.
 */
function duplicateKeys(raw: string): string[] {
  let index = 0;
  const duplicates: string[] = [];

  const skipWhitespace = () => {
    while (index < raw.length && /\s/.test(raw[index])) index += 1;
  };

  const parseString = () => {
    index += 1;
    let value = '';
    while (index < raw.length) {
      const char = raw[index];
      index += 1;
      if (char === '\\') {
        value += raw[index];
        index += 1;
      } else if (char === '"') {
        return value;
      } else {
        value += char;
      }
    }
    throw new Error('Unterminated string');
  };

  const parseValue = (path: string) => {
    skipWhitespace();
    const char = raw[index];
    if (char === '{') {
      parseObject(path);
    } else if (char === '[') {
      parseArray(path);
    } else if (char === '"') {
      parseString();
    } else {
      while (index < raw.length && !/[\s,\]}]/.test(raw[index])) index += 1;
    }
  };

  const parseArray = (path: string) => {
    index += 1;
    skipWhitespace();
    if (raw[index] === ']') {
      index += 1;
      return;
    }
    let item = 0;
    while (true) {
      parseValue(`${path}[${item}]`);
      item += 1;
      skipWhitespace();
      if (raw[index] === ',') {
        index += 1;
        continue;
      }
      if (raw[index] === ']') {
        index += 1;
        return;
      }
      throw new Error(`Invalid array at ${path}`);
    }
  };

  const parseObject = (path: string) => {
    index += 1;
    const seen = new Set<string>();
    skipWhitespace();
    if (raw[index] === '}') {
      index += 1;
      return;
    }
    while (true) {
      skipWhitespace();
      const key = parseString();
      const keyPath = path ? `${path}.${key}` : key;
      if (seen.has(key)) duplicates.push(keyPath);
      seen.add(key);
      skipWhitespace();
      if (raw[index] !== ':') throw new Error(`Expected ":" at ${keyPath}`);
      index += 1;
      parseValue(keyPath);
      skipWhitespace();
      if (raw[index] === ',') {
        index += 1;
        continue;
      }
      if (raw[index] === '}') {
        index += 1;
        return;
      }
      throw new Error(`Invalid object at ${keyPath}`);
    }
  };

  parseValue('');
  return duplicates;
}

describe('translation files', () => {
  it('finds the locale files', () => {
    expect(Object.keys(files).length).toBeGreaterThan(0);
  });

  it.each(Object.entries(files))('%s has no duplicate keys', (_path, raw) => {
    expect(duplicateKeys(raw)).toEqual([]);
  });
});
