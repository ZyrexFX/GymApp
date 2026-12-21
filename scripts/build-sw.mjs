import { createHash } from 'node:crypto';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const publicDir = path.join(root, 'public');

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

// Expo may generate its own favicon.ico from app.json; keep the Physiq ICO.
await cp(path.join(publicDir, 'favicon.ico'), path.join(dist, 'favicon.ico'));

const ignored = new Set(['sw.js', 'metadata.json', '_redirects']);
const files = (await walk(dist))
  .map((file) => path.relative(dist, file).split(path.sep).join('/'))
  .filter((file) => !ignored.has(file))
  .sort();

const hash = createHash('sha256');
const precache = [];

for (const file of files) {
  const bytes = await readFile(path.join(dist, file));
  hash.update(file);
  hash.update('\0');
  hash.update(bytes);
  hash.update('\0');
  precache.push(`/${file}`);
}

const version = hash.digest('hex').slice(0, 12);
const template = await readFile(path.join(publicDir, 'sw.js'), 'utf8');
const serviceWorker = template
  .replace('__SW_VERSION__', version)
  .replace('__SW_PRECACHE__', JSON.stringify(precache));

await writeFile(path.join(dist, 'sw.js'), serviceWorker);

console.log(`[pwa] sw.js ${version}: ${precache.length} shell files`);
