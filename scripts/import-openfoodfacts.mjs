// Fetches curated Open Food Facts search results into a local JSON snapshot.
// Usage: npm run foods:openfoodfacts -- --out openfoodfacts-export.json
// Data is provided by Open Food Facts contributors under ODbL (https://world.openfoodfacts.org/).
import fs from 'node:fs';
import path from 'node:path';

import { argValue } from './lib/load-env.mjs';

const DEFAULT_TERMS = [
  'oats',
  'greek yogurt',
  'peanut butter',
  'almond milk',
  'soy milk',
  'whey protein',
  'protein bar',
  'whole wheat bread',
  'brown rice',
  'whole wheat pasta',
  'olive oil',
  'canned tuna',
  'chicken breast',
  'tofu',
  'tempeh',
  'cottage cheese',
  'dark chocolate',
];

const FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'brands',
  'nutriments',
  'serving_quantity',
  'serving_size',
  'quantity',
  'categories_tags',
  'countries_tags',
  'image_url',
  'labels_tags',
].join(',');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseTerms() {
  const raw = argValue('--terms', '');
  const terms = raw
    ? raw
        .split(',')
        .map((term) => term.trim())
        .filter(Boolean)
    : DEFAULT_TERMS;
  return terms;
}

async function fetchTerm(term, pageSize, attempts) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
    url.searchParams.set('search_terms', term);
    url.searchParams.set('search_simple', '1');
    url.searchParams.set('action', 'process');
    url.searchParams.set('json', '1');
    url.searchParams.set('page_size', String(pageSize));
    url.searchParams.set('sort_by', 'popularity_key');
    url.searchParams.set('fields', FIELDS);

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'PhysiqGymApp/0.1 (non-commercial; contact: support@gymapp.app)',
          Accept: 'application/json',
        },
      });
      const contentType = response.headers.get('content-type') ?? '';
      if (response.ok && contentType.includes('json')) {
        const data = await response.json();
        return data.products ?? [];
      }
      console.log(`  retry ${term}: HTTP ${response.status} ${contentType}`);
    } catch (error) {
      console.log(`  retry ${term}: ${error instanceof Error ? error.message : String(error)}`);
    }

    await sleep(Math.min(30000, 3000 + attempt * 3000));
  }

  throw new Error(`Open Food Facts request failed for "${term}"`);
}

const terms = parseTerms();
const pageSize = Number(argValue('--limit', '20'));
const attempts = Number(argValue('--attempts', '6'));
const out = path.resolve(argValue('--out', 'openfoodfacts-export.json'));

const result = {};
for (const term of terms) {
  process.stdout.write(`Fetching ${term}... `);
  result[term] = await fetchTerm(term, pageSize, attempts);
  console.log(`${result[term].length} products`);
  await sleep(1200);
}

fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(`Saved snapshot to ${out}`);
