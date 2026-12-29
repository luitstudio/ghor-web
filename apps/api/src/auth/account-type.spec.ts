import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import type { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { EventsService } from '../events/events.service';
import type { OtpService } from './otp.service';
import type { AuditService } from '../audit/audit.service';

// Account type (profiles.role): onboarding sets it once, becomeOwner() is the only
// self-service change afterwards, and neither can touch an admin's role.

type Row = {
  id: string;
  fullName: string | null;
  role: 'seeker' | 'owner' | 'admin';
  phone: string;
  idDocumentUrl: string | null;
};
type Where = {
  id: string;
  role?: string;
  fullName?: string | null | { not: null };
};

function setup(start: Partial<Row>) {
  const row: Row = {
    id: 'u1',
    fullName: null,
    role: 'seeker',
    phone: '+910000000000',
    idDocumentUrl: 'private',
    ...start,
  };
  const matches = (w: Where) =>
    w.id === row.id &&
    (w.role === undefined || w.role === row.role) &&
    (w.fullName === undefined ||
      (w.fullName !== null && typeof w.fullName === 'object'
        ? row.fullName !== null
        : w.fullName === row.fullName));
  const prisma = {
    profile: {
      findUniqueOrThrow: jest.fn(async () => ({ ...row })),
      update: jest.fn(async ({ data }: { data: Partial<Row> }) => ({
        ...Object.assign(row, data),
      })),
      updateMany: jest.fn(
        async ({ where, data }: { where: Where; data: Partial<Row> }) => {
          if (!matches(where)) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
    },
    refreshToken: { create: jest.fn(async () => ({})) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const events = { record: jest.fn() };
  const audit = { record: jest.fn(async () => undefined) };
  const auth = new AuthService(
    prisma as unknown as PrismaService,
    {
      sign: () => 'jwt',
      signAsync: async () => 'jwt',
      decode: () => ({ exp: 4102444800 }),
    } as unknown as JwtService,
    {
      get: () => '15m',
      getOrThrow: () => 'test-only',
    } as unknown as ConfigService,
    events as unknown as EventsService,
    {} as OtpService,
    audit as unknown as AuditService,
  );
  return { auth, row, events, audit };
}

describe('completeOnboarding', () => {
  it.each(['seeker', 'owner'] as const)(
    'sets the chosen role (%s) the first time',
    async (role) => {
      const { auth, row, events } = setup({});
      const res = await auth.completeOnboarding('u1', {
        fullName: 'Asha',
        role,
      });
      expect(row).toMatchObject({ fullName: 'Asha', role });
      expect(res.profile).not.toHaveProperty('idDocumentUrl');
      expect(Boolean(res.accessToken)).toBe(role === 'owner');
      expect(events.record).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ['seeker', 'owner'],
    ['owner', 'seeker'],
  ] as const)(
    'keeps %s when %s is submitted later',
    async (role, submitted) => {
      const { auth, row, events } = setup({ fullName: 'Asha', role });
      const res = await auth.completeOnboarding('u1', {
        fullName: 'Asha B',
        role: submitted,
      });
      expect(row).toMatchObject({ fullName: 'Asha B', role });
      expect(res).toMatchObject({ profile: { role }, accessToken: null });
      expect(events.record).not.toHaveBeenCalled();
    },
  );

  it('never demotes an admin', async () => {
    const { auth, row } = setup({ role: 'admin' });
    await auth.completeOnboarding('u1', { fullName: 'Asha', role: 'seeker' });
    expect(row).toMatchObject({ fullName: 'Asha', role: 'admin' });
  });
});

describe('becomeOwner', () => {
  it('upgrades a seeker once and is safe to repeat', async () => {
    const { auth, row, audit } = setup({ fullName: 'Asha' });
    const before = { ...row };
    const first = await auth.becomeOwner('u1');
    const again = await auth.becomeOwner('u1');
    expect(row).toEqual({ ...before, role: 'owner' });
    expect(first.accessToken).toBeTruthy();
    expect(first.profile).not.toHaveProperty('idDocumentUrl');
    expect(again).toMatchObject({
      profile: { role: 'owner' },
      accessToken: null,
      refreshToken: null,
    });
    expect(audit.record).toHaveBeenCalledTimes(1);
  });

  it('needs onboarding to be finished', async () => {
    const { auth, row, audit } = setup({});
    await expect(auth.becomeOwner('u1')).rejects.toThrow(BadRequestException);
    expect(row.role).toBe('seeker');
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('refuses an admin and leaves the role alone', async () => {
    const { auth, row, audit } = setup({ fullName: 'Asha', role: 'admin' });
    await expect(auth.becomeOwner('u1')).rejects.toThrow(ForbiddenException);
    expect(row.role).toBe('admin');
    expect(audit.record).not.toHaveBeenCalled();
  });
});
