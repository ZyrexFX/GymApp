// Fetches FatSecret Platform API search results into a local JSON snapshot.
// Usage: npm run foods:fatsecret -- --out fatsecret-export.json
// Requires FATSECRET_CLIENT_ID and FATSECRET_CLIENT_SECRET in the environment or .env.local.
// The FatSecret application must allow the public IP running this script and its
// OAuth 2.0 client must have access to the foods.search scope.
import fs from 'node:fs';
import path from 'node:path';

import { argValue, loadEnvFile } from './lib/load-env.mjs';

const DEFAULT_QUERIES = [
  'chicken breast',
  'white rice',
  'banana',
  'egg',
  'salmon',
  'greek yogurt',
  'peanut butter',
  'whey protein',
  'protein bar',
  'oats',
  'sweet potato',
  'broccoli',
  'almond milk',
  'tofu',
  'tempeh',
  'beef steak',
  'shrimp',
  'avocado',
];

function tokenErrorMessage(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed.error_description || parsed.error || text.slice(0, 200);
  } catch {
    return text.slice(0, 200);
  }
}

function apiErrorMessage(text) {
  try {
    const parsed = JSON.parse(text);
    const error = parsed.error ?? parsed;
    if (error) return `${error.code ?? 'unknown'}: ${error.message ?? text.slice(0, 200)}`;
  } catch {
    // Fall through to the XML error format used by the FatSecret API.
  }
  const code = text.match(/<code>([^<]+)<\/code>/)?.[1];
  const message = text.match(/<message>([^<]+)<\/message>/)?.[1];
  return code || message ? `${code ?? 'unknown'}: ${message ?? ''}`.trim() : text.slice(0, 200);
}

async function getToken(clientId, clientSecret) {
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetch('https://oauth.fatsecret.com/connect/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`FatSecret token failed (${response.status}): ${tokenErrorMessage(text)}`);
  }
  const token = JSON.parse(text).access_token;
  if (!token) throw new Error('FatSecret token response did not contain access_token');
  return token;
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function round(value, digits = 2) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const factor = 10 ** digits;
  return Math.round(number * factor) / factor;
}

function normalizeFood(food) {
  const servings = asArray(food.servings?.serving).map((serving) => ({
    serving_id: serving.serving_id ? String(serving.serving_id) : null,
    serving_description: serving.serving_description ?? '',
    metric_serving_amount: serving.metric_serving_amount ?? null,
    metric_serving_unit: serving.metric_serving_unit ?? null,
    calories: serving.calories ?? null,
    protein: serving.protein ?? null,
    carbohydrate: serving.carbohydrate ?? null,
    fat: serving.fat ?? null,
    fiber: serving.fiber ?? null,
  }));

  const metricServings = servings.filter((serving) => {
    const amount = Number(serving.metric_serving_amount);
    return (
      amount > 0 && (serving.metric_serving_unit === 'g' || serving.metric_serving_unit === 'ml')
    );
  });
  const per100Serving =
    metricServings.find((serving) => Number(serving.metric_serving_amount) === 100) ??
    metricServings[0] ??
    null;
  const factor = per100Serving ? 100 / Number(per100Serving.metric_serving_amount) : null;

  return {
    food_id: food.food_id ? String(food.food_id) : null,
    food_name: food.food_name ?? '',
    brand_name: food.brand_name ?? '',
    food_type: food.food_type ?? '',
    food_url: food.food_url ?? '',
    serving_description: per100Serving?.serving_description ?? null,
    serving_grams: per100Serving ? Number(per100Serving.metric_serving_amount) : null,
    per_100g: per100Serving
      ? {
          kcal: round(Number(per100Serving.calories) * factor),
          protein_g: round(Number(per100Serving.protein) * factor),
          carbs_g: round(Number(per100Serving.carbohydrate) * factor),
          fat_g: round(Number(per100Serving.fat) * factor),
          fiber_g: round(Number(per100Serving.fiber ?? 0) * factor),
        }
      : null,
    servings,
  };
}

async function searchFoods(token, query, maxResults) {
  const url = new URL('https://platform.fatsecret.com/rest/foods/search/v4');
  url.searchParams.set('search_expression', query);
  url.searchParams.set('max_results', String(maxResults));
  url.searchParams.set('format', 'json');

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(
      `FatSecret search "${query}" failed (${response.status}): ${apiErrorMessage(text)}`,
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`FatSecret search "${query}" returned non-JSON: ${apiErrorMessage(text)}`);
  }
  if (parsed.error) {
    throw new Error(`FatSecret search "${query}" failed: ${apiErrorMessage(text)}`);
  }
  return asArray(parsed.foods_search?.results?.food).map(normalizeFood);
}

loadEnvFile();

const clientId = process.env.FATSECRET_CLIENT_ID;
const clientSecret = process.env.FATSECRET_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  throw new Error(
    'Set FATSECRET_CLIENT_ID and FATSECRET_CLIENT_SECRET in .env.local or the environment.',
  );
}

const rawQueries = argValue('--queries', '');
const queries = rawQueries
  ? rawQueries
      .split(',')
      .map((query) => query.trim())
      .filter(Boolean)
  : DEFAULT_QUERIES;
const maxResults = Number(argValue('--limit', '5'));
const out = path.resolve(argValue('--out', 'fatsecret-export.json'));

const token = await getToken(clientId, clientSecret);
const result = {};
for (const query of queries) {
  process.stdout.write(`Fetching ${query}... `);
  result[query] = await searchFoods(token, query, maxResults);
  console.log(`${result[query].length} foods`);
}

fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(`Saved snapshot to ${out}`);
