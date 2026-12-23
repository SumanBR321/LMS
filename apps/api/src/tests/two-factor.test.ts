import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Secret, TOTP } from 'otpauth';

// As in production, where administrators must use two-step login.
process.env.REQUIRE_ADMIN_2FA = 'true';
const { createApp } = await import('../app.js');
const { prisma } = await import('../db/prisma.js');
const { hashPassword } = await import('../lib/crypto.js');
const { authLimiter } = await import('../middleware/rateLimit.js');

const app = createApp();
const EMAIL = 'admin@example.test';
const PASSWORD = 'a-good-password';

beforeEach(async () => {
  for (const ip of ['127.0.0.1', '::ffff:127.0.0.1']) authLimiter.resetKey(ip);
  await prisma.$executeRaw`TRUNCATE "User", "LoginThrottle", "AuditLog" CASCADE`;
  await prisma.user.create({
    data: {
      email: EMAIL,
      fullName: 'Admin',
      passwordHash: await hashPassword(PASSWORD),
      role: 'admin',
      status: 'active',
    },
  });
});
afterAll(async () => {
  vi.useRealTimers();
  await prisma.$disconnect();
});

const logIn = (code?: string, password = PASSWORD) =>
  request(app).post('/api/v1/auth/login').send({ email: EMAIL, password, code });

type Reply = Awaited<ReturnType<typeof logIn>>;
function sessionOf(res: Reply) {
  const cookies = (res.get('Set-Cookie') ?? []).map((c) => c.split(';')[0]!);
  const csrf = cookies.find((c) => c.startsWith('csrf_token='))!.split('=')[1]!;
  return (method: 'get' | 'post', path: string, body?: object) =>
    request(app)
      [method](`/api/v1${path}`)
      .set('Cookie', cookies.join('; '))
      .set('X-CSRF-Token', csrf)
      .send(body);
}

/** A code for now, or for a later 30-second step. */
const codeFor = (secret: string, step = 0) =>
  new TOTP({ secret: Secret.fromBase32(secret) }).generate({ timestamp: Date.now() + step * 30_000 });

async function turnOn() {
  const as = sessionOf(await logIn());
  const { secret, url } = (await as('post', '/auth/two-factor/setup', { password: PASSWORD })).body;
  const res = await as('post', '/auth/two-factor/enable', { code: codeFor(secret) });
  return { as, secret, url, res, recoveryCodes: res.body.recoveryCodes as string[] };
}

describe('Two-step login', () => {
  it('keeps an administrator out of everything until it is set up', async () => {
    const as = sessionOf(await logIn());
    const blocked = await as('get', '/admin/dashboard');
    expect([blocked.status, blocked.body.error.code]).toEqual([403, 'TWO_FACTOR_SETUP_REQUIRED']);
    expect((await as('get', '/auth/me')).body.user.twoFactorSetupRequired).toBe(true);

    const other = sessionOf(await logIn());
    const { as: ready, res, url } = await turnOn();
    expect(res.status).toBe(200);
    expect(url).toContain('otpauth://totp/');
    expect((await ready('get', '/admin/dashboard')).status).toBe(200);
    // Sessions from before it was on end.
    expect((await other('post', '/auth/refresh')).status).toBe(401);
  });

  it('needs the password to start, and a right code to turn on', async () => {
    const as = sessionOf(await logIn());
    const setup = (password: string) => as('post', '/auth/two-factor/setup', { password });
    expect((await setup('wrong')).status).toBe(400);
    const { secret } = (await setup(PASSWORD)).body;
    const stored = await prisma.user.findFirstOrThrow();
    expect(stored.totpSecret).not.toContain(secret);
    expect((await as('post', '/auth/two-factor/enable', { code: '000000' })).status).toBe(400);
    expect((await logIn()).status).toBe(200);
    expect((await request(app).post('/api/v1/auth/two-factor/setup').send({})).status).toBe(401);
  });

  it('asks for a code after the right password only, and takes each code once', async () => {
    const { secret } = await turnOn();
    expect((await logIn(undefined, 'wrong')).body.error.code).toBe('INVALID_CREDENTIALS');
    const asked = await logIn();
    expect([asked.status, asked.body.error.code]).toEqual([401, 'TWO_FACTOR_REQUIRED']);
    expect(asked.get('Set-Cookie')).toBeUndefined();

    // The code that turned it on has been used already.
    expect((await logIn(codeFor(secret))).body.error.code).toBe('TWO_FACTOR_INVALID');
    const next = codeFor(secret, 1);
    const both = await Promise.all([logIn(next), logIn(next)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 401]);
  });

  it('locks after five wrong codes, even with the password step in between', async () => {
    await turnOn();
    for (let i = 0; i < 5; i++) {
      expect((await logIn('000000')).status).toBe(401);
      if (i < 4) expect((await logIn()).body.error.code).toBe('TWO_FACTOR_REQUIRED');
    }
    expect((await logIn()).body.error.code).toBe('LOGIN_LOCKED');
  });

  it('accepts each recovery code once, however it is typed', async () => {
    const { recoveryCodes } = await turnOn();
    expect(new Set(recoveryCodes).size).toBe(8);
    const typed = recoveryCodes[0]!.toLowerCase().replace('-', ' ');
    expect((await logIn(typed)).status).toBe(200);
    expect((await logIn(typed)).status).toBe(401);
    expect((await prisma.user.findFirstOrThrow()).recoveryCodes).toHaveLength(7);
  });

  it('turns off only with the password and a code, and logs both changes', async () => {
    const { as, recoveryCodes } = await turnOn();
    const off = (password: string, code: string) =>
      as('post', '/auth/two-factor/disable', { password, code });
    expect((await off('wrong', recoveryCodes[0]!)).status).toBe(400);
    expect((await off(PASSWORD, 'AAAAA-AAAAA')).status).toBe(400);
    expect((await off(PASSWORD, recoveryCodes[0]!)).status).toBe(204);
    expect((await logIn()).status).toBe(200);
    const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } });
    expect(logs.map((l) => l.action)).toEqual(['user.two_step_login_on', 'user.two_step_login_off']);
  });

  it('is not offered to learners', async () => {
    await prisma.user.updateMany({ data: { role: 'learner' } });
    const as = sessionOf(await logIn());
    expect((await as('post', '/auth/two-factor/setup', { password: PASSWORD })).status).toBe(403);
  });
});
