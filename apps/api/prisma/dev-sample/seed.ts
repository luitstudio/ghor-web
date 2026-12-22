/*
 * GHOR local design-review dataset — 24 fictional, published sample listings.
 *
 *   npm run dev-sample:seed      # create or refresh (repeatable)
 *   npm run dev-sample:remove    # delete every sample row and the downloaded photos
 *
 * LOCAL ONLY. Refuses to run unless NODE_ENV=development, the database host is local,
 * the database name is allow-listed (DEV_SAMPLE_ALLOWED_DATABASES, default "ghor_local"),
 * the connected database confirms that name, and no hosted/staging platform is detected.
 *
 * Touches only its own rows: fixed ids under SAMPLE_ID_PREFIX (owners, listings, images).
 * Existing users, listings, drafts and conversations are never read or changed.
 * No reviews, verification badges, approvals by a person, phone numbers or activity are
 * created: sample owners have no phone (they cannot sign in), phone_verified=false,
 * id_verification_status=none, and listings carry no approval source.
 *
 * Photos: illustrative stock images listed with source, author and licence in
 * photos.json, downloaded into apps/web/public/dev-sample (git-ignored, never deployed).
 * Production Cloudinary signed uploads are untouched — these rows are written directly to
 * the local database, not through the upload API.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { LOCALITY_CENTRES, SAMPLE_LISTINGS, SAMPLE_NOTICE, SAMPLE_OWNERS } from './listings';

// Shared with apps/web/features/listings/sample.ts — keep in sync.
export const SAMPLE_ID_PREFIX = 'dec0de00-5a3e-4000-';
const ownerId = (n: number) => `${SAMPLE_ID_PREFIX}8001-${String(n).padStart(12, '0')}`;
const listingId = (n: number) => `${SAMPLE_ID_PREFIX}8000-${String(n).padStart(12, '0')}`;
const imageId = (n: number, pos: number) =>
  `${SAMPLE_ID_PREFIX}8002-${String(n).padStart(6, '0')}${String(pos).padStart(6, '0')}`;

const PHOTO_DIR = path.resolve(__dirname, '../../../web/public/dev-sample');
const MANIFEST = path.resolve(__dirname, 'photos.json');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const HOSTED_ENV_MARKERS = ['VERCEL', 'RAILWAY_ENVIRONMENT', 'RENDER', 'FLY_APP_NAME', 'K_SERVICE', 'AWS_EXECUTION_ENV', 'HEROKU_APP_NAME', 'DYNO', 'CI'];

interface ManifestPhoto {
  listing: number;
  position: number;
  file: string;
  source: string;
  sourceId: string;
  pageUrl: string;
  downloadUrl: string;
  author: string;
  authorUrl: string;
  license: string;
  licenseUrl: string;
  attributionRequired: boolean;
  description: string;
}

function refuse(reason: string): never {
  console.error(`dev-sample: refusing to run — ${reason}`);
  process.exit(1);
}

// Never prints the connection string or credentials.
function guard(): string {
  const env = process.env;
  if (env.NODE_ENV !== 'development') refuse(`NODE_ENV must be "development" (is "${env.NODE_ENV ?? ''}")`);
  const hosted = HOSTED_ENV_MARKERS.filter((k) => env[k]);
  if (hosted.length) refuse(`hosted/CI environment detected (${hosted.join(', ')})`);
  const allowed = (env.DEV_SAMPLE_ALLOWED_DATABASES ?? 'ghor_local').split(',').map((s) => s.trim()).filter(Boolean);
  let dbName = '';
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    const raw = env[key];
    if (!raw) {
      if (key === 'DATABASE_URL') refuse('DATABASE_URL is not set');
      continue;
    }
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      refuse(`${key} is not a valid URL`);
    }
    if (!LOCAL_HOSTS.has(url.hostname)) refuse(`${key} must point at a local database host`);
    if (/prod|staging|stage/i.test(raw)) refuse(`${key} looks like a production/staging database`);
    const name = decodeURIComponent(url.pathname.replace(/^\//, ''));
    if (!allowed.includes(name)) refuse(`${key} database "${name}" is not in DEV_SAMPLE_ALLOWED_DATABASES`);
    if (key === 'DATABASE_URL') dbName = name;
  }
  return dbName;
}

async function confirmConnection(prisma: PrismaClient, expected: string) {
  const rows = await prisma.$queryRaw<{ db: string }[]>`select current_database() as db`;
  if (rows[0]?.db !== expected) refuse(`connected database "${rows[0]?.db}" does not match "${expected}"`);
}

function readManifest(): ManifestPhoto[] {
  return (JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) as { photos: ManifestPhoto[] }).photos;
}

// A few attempts with backoff: long downloads over home connections drop occasionally.
async function download(p: ManifestPhoto): Promise<Buffer> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(p.downloadUrl, { headers: { 'User-Agent': 'GHOR-local-design-review/1.0 (development seed)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const type = res.headers.get('content-type') ?? '';
      if (!type.startsWith('image/jpeg')) throw new Error(`unexpected content type "${type}"`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      lastError = e;
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
  throw new Error(`photo download failed for ${p.file} from ${p.source}: ${lastError instanceof Error ? lastError.message : lastError}`);
}

async function ensurePhotos(photos: ManifestPhoto[]) {
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  let fetched = 0;
  for (const p of photos) {
    const target = path.join(PHOTO_DIR, path.basename(p.file));
    if (fs.existsSync(target) && fs.statSync(target).size > 10_000) continue;
    fs.writeFileSync(target, await download(p));
    fetched++;
  }
  // Credits per listing, read by the web app's sample notice (Commons photos require it).
  const credits: Record<string, { author: string; authorUrl: string; source: string; license: string; licenseUrl: string; pageUrl: string }[]> = {};
  for (const p of photos) {
    (credits[listingId(p.listing)] ??= []).push({
      author: p.author, authorUrl: p.authorUrl, source: p.source, license: p.license, licenseUrl: p.licenseUrl, pageUrl: p.pageUrl,
    });
  }
  fs.writeFileSync(path.join(PHOTO_DIR, 'credits.json'), JSON.stringify(credits, null, 1));
  return fetched;
}

async function seed(prisma: PrismaClient) {
  const photos = readManifest();
  const fetched = await ensurePhotos(photos);

  for (const o of SAMPLE_OWNERS) {
    const data = {
      fullName: o.fullName,
      role: 'owner' as const,
      phone: null,
      phoneVerified: false,
      idVerificationStatus: 'none' as const,
      lastActiveAt: null,
      banned: false,
      deletedAt: null,
    };
    await prisma.profile.upsert({ where: { id: ownerId(o.n) }, create: { id: ownerId(o.n), ...data }, update: data });
  }

  const now = Date.now();
  for (const l of SAMPLE_LISTINGS) {
    const [latitude, longitude] = LOCALITY_CENTRES[l.locality];
    const id = listingId(l.n);
    const data = {
      ownerId: ownerId(l.owner),
      title: l.title,
      description: `${SAMPLE_NOTICE}\n\n${l.details}`,
      propertyType: l.propertyType,
      rent: l.rent,
      deposit: l.deposit,
      locality: l.locality,
      city: 'Guwahati',
      state: 'Assam',
      availableFrom: new Date(`${l.availableFrom}T00:00:00Z`),
      amenities: Object.fromEntries(l.amenities.map((a) => [a, true])),
      // PG details: only what the sample "owner" stated; everything else stays null.
      pgSharing: l.pg?.sharing ?? null,
      pgFoodIncluded: l.pg?.food ?? null,
      pgBathroom: l.pg?.bathroom ?? null,
      pgBedsAvailable: l.pg?.beds ?? null,
      status: 'approved' as const,
      propertyVerified: false,
      latitude,
      longitude,
      avgRating: null,
      reviewCount: 0,
      approvalSource: null,
      approvedAt: null,
      approvedById: null,
      submittedAt: null,
      autoApproveAt: null,
      postReviewStatus: null,
      pausedAt: null,
      deletedAt: null,
      // Staggered so "Newest first" has a meaningful order.
      createdAt: new Date(now - l.n * 17 * 60 * 60 * 1000),
    };
    await prisma.listing.upsert({ where: { id }, create: { id, ...data }, update: data });
    await prisma.listingImage.deleteMany({ where: { listingId: id } });
    await prisma.listingImage.createMany({
      data: photos
        .filter((p) => p.listing === l.n)
        .sort((a, b) => a.position - b.position)
        .map((p) => ({ id: imageId(l.n, p.position), listingId: id, cloudinaryUrl: p.file, position: p.position })),
    });
  }
  console.log(
    `dev-sample: ${SAMPLE_OWNERS.length} sample owners, ${SAMPLE_LISTINGS.length} published sample listings, ${photos.length} photos (${fetched} downloaded now).`,
  );
}

async function remove(prisma: PrismaClient) {
  const listings = await prisma.listing.deleteMany({ where: { id: { in: SAMPLE_LISTINGS.map((l) => listingId(l.n)) } } });
  const owners = await prisma.profile.deleteMany({ where: { id: { in: SAMPLE_OWNERS.map((o) => ownerId(o.n)) } } });
  fs.rmSync(PHOTO_DIR, { recursive: true, force: true });
  console.log(`dev-sample: removed ${listings.count} sample listings, ${owners.count} sample owners and the local photos.`);
}

async function main() {
  const dbName = guard();
  const prisma = new PrismaClient();
  try {
    await confirmConnection(prisma, dbName);
    if (process.argv.includes('--remove')) await remove(prisma);
    else await seed(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error('dev-sample: failed —', e instanceof Error ? e.message : e);
  process.exit(1);
});
