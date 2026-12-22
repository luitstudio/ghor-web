import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { OtpService } from './otp.service';
import type { SmsSender } from './sms-sender';
import type { PrismaService } from '../prisma/prisma.service';
import type { Clock } from '../common/clock';

// Security tests for the shared OTP engine: purpose isolation (marketplace vs admin) and
// the development-only fixed code, with the existing protections unchanged.

type Row = {
  id: string;
  phone: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  createdAt: Date;
};

function fakePrisma() {
  let rows: Row[] = [];
  let seq = 0;
  const latest = (phone: string) =>
    rows
      .filter((r) => r.phone === phone)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null;
  const phoneOtp = {
    findFirst: jest.fn(async ({ where }: { where: { phone: string } }) =>
      latest(where.phone),
    ),
    count: jest.fn(
      async ({
        where,
      }: {
        where: { phone: string; createdAt: { gte: Date } };
      }) =>
        rows.filter(
          (r) => r.phone === where.phone && r.createdAt >= where.createdAt.gte,
        ).length,
    ),
    create: jest.fn(
      async ({ data }: { data: Omit<Row, 'id' | 'attempts'> }) => {
        const row = { ...data, id: `otp-${++seq}`, attempts: 0 };
        rows.push(row);
        return row;
      },
    ),
    delete: jest.fn(async ({ where }: { where: { id: string } }) => {
      rows = rows.filter((r) => r.id !== where.id);
    }),
    updateMany: jest.fn(
      async ({
        where,
      }: {
        where: { id: string; attempts: { lt: number } };
      }) => {
        const r = rows.find(
          (x) => x.id === where.id && x.attempts < where.attempts.lt,
        );
        if (r) r.attempts += 1;
        return { count: r ? 1 : 0 };
      },
    ),
    deleteMany: jest.fn(async ({ where }: { where: { id: string } }) => {
      const before = rows.length;
      rows = rows.filter((r) => r.id !== where.id);
      return { count: before - rows.length };
    }),
  };
  return { prisma: { phoneOtp } as unknown as PrismaService, rows: () => rows };
}

const SEEKER = '+919990000002';
const OWNER = '+919990000001';
const NOT_ALLOWLISTED = '+919990000009';
const REAL = '+919876543210';
const ENV_KEYS = [
  'NODE_ENV',
  'DATABASE_URL',
  'DIRECT_URL',
  'DEV_FIXED_OTP',
  'DEV_FIXED_OTP_PHONES',
] as const;

describe('OtpService', () => {
  const saved: Record<string, string | undefined> = {};
  let now: number;
  let sent: Array<{ phone: string; code: string }>;
  let store: ReturnType<typeof fakePrisma>;

  const clock = { now: () => new Date(now) } as Clock;
  const sms: SmsSender = {
    sendOtp: async (phone, code) => {
      sent.push({ phone, code });
    },
  };
  const make = () => new OtpService(store.prisma, clock, sms);
  const lastCode = () => sent[sent.length - 1].code;
  const enableFixed = () => {
    process.env.NODE_ENV = 'development';
    process.env.DATABASE_URL =
      'postgresql://ghor:pw@127.0.0.1:55433/ghor_local';
    delete process.env.DIRECT_URL;
    process.env.DEV_FIXED_OTP = '480917';
    process.env.DEV_FIXED_OTP_PHONES = `${OWNER},${SEEKER},+919990000003`;
  };

  beforeEach(() => {
    for (const k of ENV_KEYS) saved[k] = process.env[k];
    delete process.env.DEV_FIXED_OTP;
    delete process.env.DEV_FIXED_OTP_PHONES;
    now = Date.UTC(2026, 11, 22, 10, 0, 0);
    sent = [];
    store = fakePrisma();
  });
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  describe('without fixed OTP configured (default)', () => {
    it('issues random 6-digit codes that verify once for their own purpose', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      expect(lastCode()).toMatch(/^\d{6}$/);
      expect(store.rows()[0].codeHash).not.toContain(lastCode()); // stored hashed
      await expect(
        otp.verifyAndConsume(SEEKER, lastCode(), 'marketplace'),
      ).resolves.toBeUndefined();
      await expect(
        otp.verifyAndConsume(SEEKER, lastCode(), 'marketplace'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('does not treat 480917 as special', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      if (lastCode() === '480917') return; // 1-in-a-million random collision
      await expect(
        otp.verifyAndConsume(SEEKER, '480917', 'marketplace'),
      ).rejects.toThrow('Incorrect code');
    });
  });

  describe('purpose isolation (shared phone_otps table)', () => {
    it('a marketplace code cannot be redeemed through admin login', async () => {
      const otp = make();
      await otp.send(OWNER, 'marketplace');
      await expect(
        otp.verifyAndConsume(OWNER, lastCode(), 'admin'),
      ).rejects.toThrow('Incorrect code');
    });

    it('an admin code cannot be redeemed through marketplace login', async () => {
      const otp = make();
      await otp.send(OWNER, 'admin');
      await expect(
        otp.verifyAndConsume(OWNER, lastCode(), 'marketplace'),
      ).rejects.toThrow('Incorrect code');
    });
  });

  describe('development fixed OTP', () => {
    beforeEach(enableFixed);

    it('uses the fixed code for allowlisted marketplace numbers (seeker and owner)', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      expect(lastCode()).toBe('480917');
      await expect(
        otp.verifyAndConsume(SEEKER, '480917', 'marketplace'),
      ).resolves.toBeUndefined();
      await otp.send(OWNER, 'marketplace');
      expect(lastCode()).toBe('480917');
      await expect(
        otp.verifyAndConsume(OWNER, '480917', 'marketplace'),
      ).resolves.toBeUndefined();
    });

    it('still stores only a hash, never the fixed code', async () => {
      await make().send(SEEKER, 'marketplace');
      expect(store.rows()[0].codeHash).not.toContain('480917');
    });

    it('rejects an incorrect code', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      await expect(
        otp.verifyAndConsume(SEEKER, '654321', 'marketplace'),
      ).rejects.toThrow('Incorrect code');
    });

    it.each([NOT_ALLOWLISTED, REAL])(
      'gives a non-allowlisted number (%s) a random code; 480917 fails',
      async (phone) => {
        const otp = make();
        await otp.send(phone, 'marketplace');
        const code = lastCode();
        expect(code).toMatch(/^\d{6}$/);
        if (code === '480917') return; // random collision
        await expect(
          otp.verifyAndConsume(phone, '480917', 'marketplace'),
        ).rejects.toThrow('Incorrect code');
        await expect(
          otp.verifyAndConsume(phone, code, 'marketplace'),
        ).resolves.toBeUndefined();
      },
    );

    it('requires a requested challenge: no code, no login (not a bypass)', async () => {
      await expect(
        make().verifyAndConsume(SEEKER, '480917', 'marketplace'),
      ).rejects.toThrow('No code was requested');
    });

    it('never issues the fixed code for admin login, even for an allowlisted number', async () => {
      const otp = make();
      await otp.send(OWNER, 'admin');
      const code = lastCode();
      if (code === '480917') return; // random collision
      await expect(
        otp.verifyAndConsume(OWNER, '480917', 'admin'),
      ).rejects.toThrow('Incorrect code');
      await expect(
        otp.verifyAndConsume(OWNER, code, 'admin'),
      ).resolves.toBeUndefined();
    });

    it('a fixed marketplace code cannot be redeemed through admin login', async () => {
      const otp = make();
      await otp.send(OWNER, 'marketplace');
      await expect(
        otp.verifyAndConsume(OWNER, '480917', 'admin'),
      ).rejects.toThrow('Incorrect code');
      // ...and the failed admin attempt did not consume it for marketplace.
      await expect(
        otp.verifyAndConsume(OWNER, '480917', 'marketplace'),
      ).resolves.toBeUndefined();
    });

    it('keeps expiry', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      now += 5 * 60 * 1000 + 1;
      await expect(
        otp.verifyAndConsume(SEEKER, '480917', 'marketplace'),
      ).rejects.toThrow('expired');
    });

    it('keeps the attempt limit: after 5 wrong guesses even the right code is refused', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      for (let i = 0; i < 5; i++) {
        await expect(
          otp.verifyAndConsume(SEEKER, '000000', 'marketplace'),
        ).rejects.toThrow('Incorrect code');
      }
      await expect(
        otp.verifyAndConsume(SEEKER, '480917', 'marketplace'),
      ).rejects.toThrow('Too many incorrect attempts');
    });

    it('keeps single use', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      await otp.verifyAndConsume(SEEKER, '480917', 'marketplace');
      await expect(
        otp.verifyAndConsume(SEEKER, '480917', 'marketplace'),
      ).rejects.toThrow('No code was requested');
    });

    it('keeps the resend cooldown and the daily cap', async () => {
      const otp = make();
      await otp.send(SEEKER, 'marketplace');
      await expect(otp.send(SEEKER, 'marketplace')).rejects.toThrow(
        BadRequestException,
      );
      for (let i = 1; i < 10; i++) {
        now += 61 * 1000;
        await otp.send(SEEKER, 'marketplace');
      }
      now += 61 * 1000;
      await expect(otp.send(SEEKER, 'marketplace')).rejects.toThrow(
        'Too many codes requested',
      );
    });
  });

  describe('fail-closed construction', () => {
    it.each(['production', 'staging', 'test'])(
      'refuses to construct with fixed OTP under NODE_ENV=%s',
      (env) => {
        enableFixed();
        process.env.NODE_ENV = env;
        expect(() => make()).toThrow(/development-only/);
      },
    );

    it('refuses an incomplete configuration', () => {
      enableFixed();
      delete process.env.DEV_FIXED_OTP_PHONES;
      expect(() => make()).toThrow(/must be set together/);
    });
  });
});
