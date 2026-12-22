// Development-only fixed OTP (2026-12-22). No SMS provider has been bought yet, so local
// marketplace sign-in needs a predictable code for a handful of synthetic test numbers.
//
// This is NOT a bypass: the fixed code only replaces the *random value* of an otherwise
// normal challenge. A code must still be requested, and is still stored hashed, expires,
// counts attempts, obeys the resend cooldown / daily cap and is consumed on use. It is
// only ever produced for marketplace login (never admin — see OtpService purpose binding).
//
// Configuration lives outside the repository (private local env):
//   DEV_FIXED_OTP=<6 digits>
//   DEV_FIXED_OTP_PHONES=+9199900000xx,+9199900000yy
// Setting either one turns on strict validation: any incomplete or unsafe configuration
// makes the API refuse to start instead of silently ignoring it.

// Synthetic range reserved for local test accounts. Real numbers can never be allowlisted.
export const SYNTHETIC_TEST_PHONE = /^\+9199900000\d{2}$/;
const CODE_FORMAT = /^\d{6}$/;
const MAX_PHONES = 20;
const LOCAL_DB_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
// Present on common hosted/staging platforms; fixed OTP must never run there.
const HOSTED_ENV_MARKERS = [
  'VERCEL',
  'RAILWAY_ENVIRONMENT',
  'RENDER',
  'FLY_APP_NAME',
  'K_SERVICE',
  'AWS_EXECUTION_ENV',
  'HEROKU_APP_NAME',
  'DYNO',
];

export type DevFixedOtp = { code: string; phones: ReadonlySet<string> };

export class DevFixedOtpConfigError extends Error {}

function isLocalDatabase(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return LOCAL_DB_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

// Returns null when fixed OTP is not configured (the normal case everywhere), the parsed
// configuration when it is configured safely, and throws otherwise.
export function loadDevFixedOtp(
  env: NodeJS.ProcessEnv = process.env,
): DevFixedOtp | null {
  const code = (env.DEV_FIXED_OTP ?? '').trim();
  const phonesRaw = (env.DEV_FIXED_OTP_PHONES ?? '').trim();
  if (!code && !phonesRaw) return null;

  const problems: string[] = [];
  if (!code || !phonesRaw) {
    problems.push(
      'DEV_FIXED_OTP and DEV_FIXED_OTP_PHONES must be set together',
    );
  }
  if (code && !CODE_FORMAT.test(code)) {
    problems.push('DEV_FIXED_OTP must be exactly 6 digits');
  }
  const phones = phonesRaw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (phonesRaw && phones.length === 0) {
    problems.push('DEV_FIXED_OTP_PHONES lists no numbers');
  }
  if (phones.length > MAX_PHONES) {
    problems.push(
      `DEV_FIXED_OTP_PHONES may list at most ${MAX_PHONES} numbers`,
    );
  }
  const notSynthetic = phones.filter((p) => !SYNTHETIC_TEST_PHONE.test(p));
  if (notSynthetic.length) {
    // Count only: never echo phone numbers into logs.
    problems.push(
      `DEV_FIXED_OTP_PHONES has ${notSynthetic.length} number(s) outside the synthetic test range +9199900000xx`,
    );
  }
  if (env.NODE_ENV !== 'development') {
    problems.push(
      `fixed OTP is development-only (NODE_ENV is "${env.NODE_ENV ?? ''}", must be "development")`,
    );
  }
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    if ((key === 'DATABASE_URL' || env[key]) && !isLocalDatabase(env[key])) {
      problems.push(
        `${key} must point at a local database (localhost/127.0.0.1)`,
      );
    }
  }
  const hosted = HOSTED_ENV_MARKERS.filter((k) => env[k]);
  if (hosted.length) {
    problems.push(`hosted environment detected (${hosted.join(', ')})`);
  }
  if (env.SMS_API_URL) {
    problems.push(
      'SMS_API_URL is set: a real SMS provider and fixed OTP cannot be combined',
    );
  }

  if (problems.length) {
    throw new DevFixedOtpConfigError(
      `Refusing to start: invalid fixed OTP configuration:\n - ${problems.join('\n - ')}`,
    );
  }
  return { code, phones: new Set(phones) };
}
