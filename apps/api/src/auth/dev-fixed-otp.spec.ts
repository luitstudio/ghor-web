import { DevFixedOtpConfigError, loadDevFixedOtp } from './dev-fixed-otp';

const LOCAL_DB = 'postgresql://ghor:pw@127.0.0.1:55433/ghor_local';
const valid = (
  over: Record<string, string | undefined> = {},
): NodeJS.ProcessEnv => ({
  NODE_ENV: 'development',
  DATABASE_URL: LOCAL_DB,
  DEV_FIXED_OTP: '480917',
  DEV_FIXED_OTP_PHONES: '+919990000001, +919990000002,+919990000003',
  ...over,
});

describe('loadDevFixedOtp', () => {
  it('is off (null) when neither variable is set — the default everywhere', () => {
    expect(loadDevFixedOtp({ NODE_ENV: 'production' })).toBeNull();
    expect(
      loadDevFixedOtp({ NODE_ENV: 'development', DATABASE_URL: LOCAL_DB }),
    ).toBeNull();
  });

  it('parses a complete, safe development configuration', () => {
    const cfg = loadDevFixedOtp(valid());
    expect(cfg?.code).toBe('480917');
    expect([...cfg!.phones].sort()).toEqual([
      '+919990000001',
      '+919990000002',
      '+919990000003',
    ]);
  });

  it.each([
    ['code without phones', { DEV_FIXED_OTP_PHONES: undefined }],
    ['phones without code', { DEV_FIXED_OTP: undefined }],
    ['empty phone list', { DEV_FIXED_OTP_PHONES: ' , ' }],
    ['5-digit code', { DEV_FIXED_OTP: '12345' }],
    ['non-numeric code', { DEV_FIXED_OTP: '12a456' }],
    [
      'a real (non-synthetic) number',
      { DEV_FIXED_OTP_PHONES: '+919990000001,+919876543210' },
    ],
    ['a number without country code', { DEV_FIXED_OTP_PHONES: '9990000001' }],
  ])('rejects an incomplete or invalid configuration: %s', (_name, over) => {
    expect(() => loadDevFixedOtp(valid(over))).toThrow(DevFixedOtpConfigError);
  });

  it.each(['production', 'staging', 'test', '', undefined])(
    'fails closed outside NODE_ENV=development (NODE_ENV=%s)',
    (nodeEnv) => {
      expect(() => loadDevFixedOtp(valid({ NODE_ENV: nodeEnv }))).toThrow(
        /development-only/,
      );
    },
  );

  it.each([
    [
      'hosted DATABASE_URL',
      { DATABASE_URL: 'postgresql://u:p@db.example.supabase.co:5432/postgres' },
    ],
    ['missing DATABASE_URL', { DATABASE_URL: undefined }],
    [
      'hosted DIRECT_URL',
      {
        DIRECT_URL:
          'postgresql://u:p@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
      },
    ],
  ])('refuses a non-local database: %s', (_name, over) => {
    expect(() => loadDevFixedOtp(valid(over))).toThrow(/local database/);
  });

  it.each(['VERCEL', 'RAILWAY_ENVIRONMENT', 'RENDER', 'FLY_APP_NAME'])(
    'refuses to run on a hosted platform (%s set)',
    (marker) => {
      expect(() => loadDevFixedOtp(valid({ [marker]: '1' }))).toThrow(
        /hosted environment/,
      );
    },
  );

  it('refuses to combine with a real SMS provider', () => {
    expect(() =>
      loadDevFixedOtp(valid({ SMS_API_URL: 'https://sms.example' })),
    ).toThrow(/SMS_API_URL/);
  });

  it('never echoes the code or phone numbers in its error message', () => {
    try {
      loadDevFixedOtp(
        valid({
          NODE_ENV: 'production',
          DEV_FIXED_OTP_PHONES: '+919876543210',
        }),
      );
      throw new Error('expected a throw');
    } catch (e) {
      const msg = (e as Error).message;
      expect(msg).not.toContain('480917');
      expect(msg).not.toContain('9876543210');
    }
  });
});
