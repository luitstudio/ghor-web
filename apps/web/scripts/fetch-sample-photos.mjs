// Build step for the design-review deployment (see lib/samplePreview.ts). Downloads the stock
// photos listed in apps/api/prisma/dev-sample/photos.json into public/dev-sample and writes
// the credits.json that the sample notice shows. Does nothing unless SAMPLE_PREVIEW=true and
// API_URL is unset. A failed download fails the build, rather than publishing broken photos.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

if (process.env.SAMPLE_PREVIEW !== 'true' || process.env.API_URL) {
  console.log('sample-photos: sample preview is off, nothing to do.');
  process.exit(0);
}

const here = import.meta.dirname;
const OUT = path.resolve(here, '../public/dev-sample');
const { photos } = JSON.parse(readFileSync(path.resolve(here, '../../api/prisma/dev-sample/photos.json'), 'utf8'));
mkdirSync(OUT, { recursive: true });

async function download(photo) {
  const target = path.join(OUT, path.basename(photo.file));
  if (existsSync(target) && statSync(target).size > 10_000) return;
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(photo.downloadUrl, {
        headers: { 'User-Agent': 'GHOR-design-review/1.0 (sample photos)' },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!(res.headers.get('content-type') ?? '').startsWith('image/jpeg')) throw new Error('not a JPEG');
      writeFileSync(target, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (e) {
      lastError = e;
      await sleep(attempt * 1500);
    }
  }
  throw new Error(`sample-photos: ${photo.file} failed: ${lastError?.message}`);
}

const queue = [...photos];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let photo = queue.shift(); photo; photo = queue.shift()) await download(photo);
  }),
);

// Same shape and ids as prisma/dev-sample/seed.ts.
const credits = {};
for (const p of photos) {
  const id = `dec0de00-5a3e-4000-8000-${String(p.listing).padStart(12, '0')}`;
  const { author, authorUrl, source, license, licenseUrl, pageUrl } = p;
  (credits[id] ??= []).push({ author, authorUrl, source, license, licenseUrl, pageUrl });
}
writeFileSync(path.join(OUT, 'credits.json'), JSON.stringify(credits));
console.log(`sample-photos: ${photos.length} photos ready.`);
