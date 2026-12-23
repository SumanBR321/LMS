import net from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

/** Minimal SMTP server, so tests cover the real SMTP connection rather than a mock. */
const inbox: { to: string; body: string }[] = [];
let refuseMail = false;
const smtp = net.createServer((socket) => {
  let buffer = '';
  let to = '';
  let inData = false;
  socket.write('220 test\r\n');
  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    for (;;) {
      const end = inData ? '\r\n.\r\n' : '\r\n';
      const at = buffer.indexOf(end);
      if (at < 0) return;
      const text = buffer.slice(0, at);
      buffer = buffer.slice(at + end.length);
      if (inData) {
        inData = false;
        // Undo quoted-printable line wrapping and escapes.
        const body = text
          .replace(/=\r\n/g, '')
          .replace(/=([0-9A-F]{2})/g, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)));
        inbox.push({ to, body });
        socket.write('250 ok\r\n');
      } else if (text.startsWith('RCPT TO:')) {
        to = text.slice(9, text.indexOf('>'));
        socket.write(refuseMail ? '451 try later\r\n' : '250 ok\r\n');
      } else if (text === 'DATA') {
        inData = true;
        socket.write('354 go\r\n');
      } else {
        socket.write(text === 'QUIT' ? '221 bye\r\n' : '250 ok\r\n');
      }
    }
  });
  socket.on('error', () => undefined);
});
await new Promise<void>((resolve) => smtp.listen(0, '127.0.0.1', resolve));
process.env.SMTP_URL = `smtp://127.0.0.1:${(smtp.address() as AddressInfo).port}`;

const { createApp } = await import('../app.js');
const { prisma } = await import('../db/prisma.js');
const { verifyPassword } = await import('../lib/crypto.js');
const { publish } = await import('../modules/notifications/announcement.service.js');
const { notify, sendDueEmails } = await import('../modules/notifications/notify.js');

const EMAIL = 'learner@example.test';
const details = { fullName: 'Test Learner', email: EMAIL, phone: '9876543210' };
const PASSWORD = 'first-password-1';

let testNumber = 0;
const app = createApp();
app.set('trust proxy', 1);
/** Each test gets its own client address so the per-IP limiter does not carry over. */
const post = (path: string, body: object) =>
  request(app)
    .post(`/api/v1/auth${path}`)
    .set('X-Forwarded-For', `10.0.0.${testNumber}`)
    .send(body);

beforeEach(async () => {
  testNumber += 1;
  inbox.length = 0;
  await prisma.$executeRaw`TRUNCATE "User", "Announcement", "SiteSetting", "ContactMessage" CASCADE`;
});
afterAll(async () => {
  await prisma.$disconnect();
  smtp.close();
});

async function nextToken(path: string, count = 1): Promise<string> {
  await vi.waitFor(() => expect(inbox).toHaveLength(count), { timeout: 5000 });
  const mail = inbox[count - 1]!;
  expect(mail.to).toBe(EMAIL);
  const match = mail.body.match(new RegExp(`http://localhost:3000${path}\\?token=([0-9a-f]{64})`));
  expect(match).not.toBeNull();
  return match![1]!;
}
const user = () => prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
const skipCooldown = () =>
  prisma.emailToken.updateMany({ data: { createdAt: new Date(Date.now() - 61_000) } });
/** Long enough for an unwanted email to arrive if one were sent. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

describe('Account emails', () => {
  it('verifies a new account once through the emailed link', async () => {
    await post('/register', { ...details, password: PASSWORD });
    const token = await nextToken('/verify-email');
    expect((await user()).status).toBe('pending');

    expect((await post('/verify-email', { token })).status).toBe(200);
    expect((await user()).status).toBe('active');
    expect((await user()).emailVerifiedAt).not.toBeNull();
    expect((await post('/verify-email', { token })).body.error.code).toBe('INVALID_TOKEN');
  });

  it('resends at most once a minute, and the newer link replaces the older one', async () => {
    await post('/register', { ...details, password: PASSWORD });
    const first = await nextToken('/verify-email');
    await post('/resend-verification', { email: EMAIL });
    await settle();
    expect(inbox).toHaveLength(1);

    await skipCooldown();
    await post('/resend-verification', { email: EMAIL });
    const second = await nextToken('/verify-email', 2);
    expect((await post('/verify-email', { token: first })).status).toBe(400);
    expect((await post('/verify-email', { token: second })).status).toBe(200);
  });

  it('does not let a stranger keep a password on an address someone else then registers', async () => {
    await post('/register', { ...details, password: 'stranger-password' });
    await post('/login', { email: EMAIL, password: 'stranger-password' });
    await post('/register', { ...details, password: PASSWORD });

    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
    expect(await verifyPassword((await user()).passwordHash, PASSWORD)).toBe(true);
  });

  it('never changes a verified account when its address is registered again', async () => {
    await post('/register', { ...details, password: PASSWORD });
    await post('/verify-email', { token: await nextToken('/verify-email') });
    await skipCooldown();
    const again = await post('/register', { ...details, password: 'stranger-password' });
    await settle();

    expect(again.status).toBe(201);
    expect(inbox).toHaveLength(1);
    expect(await verifyPassword((await user()).passwordHash, PASSWORD)).toBe(true);
  });

  it('resets the password once and ends existing sessions', async () => {
    await post('/register', { ...details, password: PASSWORD });
    await nextToken('/verify-email');
    await post('/login', { email: EMAIL, password: PASSWORD });
    await post('/forgot-password', { email: EMAIL });
    const token = await nextToken('/reset-password', 2);

    expect((await post('/verify-email', { token })).status).toBe(400);
    const body = { token, password: 'second-password-1' };
    expect((await post('/reset-password', body)).status).toBe(200);
    expect((await post('/reset-password', body)).status).toBe(400);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
    expect((await post('/login', { email: EMAIL, password: PASSWORD })).status).toBe(401);
    expect((await post('/login', { email: EMAIL, password: body.password })).status).toBe(200);
  });

  it('rejects an expired link', async () => {
    await post('/register', { ...details, password: PASSWORD });
    const token = await nextToken('/verify-email');
    await prisma.emailToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await post('/verify-email', { token })).status).toBe(400);
  });

  it('does not lift a suspension when the email is verified', async () => {
    await post('/register', { ...details, password: PASSWORD });
    const token = await nextToken('/verify-email');
    await prisma.user.updateMany({ data: { status: 'suspended' } });
    await post('/verify-email', { token });
    expect((await user()).status).toBe('suspended');
  });

  it('answers the same for unknown addresses and sends nothing', async () => {
    await post('/register', { ...details, password: PASSWORD });
    await nextToken('/verify-email');
    for (const path of ['/forgot-password', '/resend-verification']) {
      const unknown = await post(path, { email: 'nobody@example.test' });
      const known = await post(path, { email: EMAIL });
      expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    }
    await settle();
    expect(inbox.every((mail) => mail.to === EMAIL)).toBe(true);
  });

  it('stores only a hash of the emailed token', async () => {
    await post('/register', { ...details, password: PASSWORD });
    const token = await nextToken('/verify-email');
    expect((await prisma.emailToken.findFirstOrThrow()).tokenHash).not.toBe(token);
  });
});

describe('Contact form emails', () => {
  const send = () =>
    request(app)
      .post('/api/v1/contact')
      .set('X-Forwarded-For', `10.0.0.${testNumber}`)
      .send({
        name: 'Priya "Bcc: all@example.test" Shah',
        email: 'priya@example.test',
        phone: '',
        topic: 'payments',
        message: 'Where is my receipt?',
        website: '',
      });

  it('go to the support address, and replies go to the visitor', async () => {
    const value = {
      supportEmail: 'help@example.test',
      supportPhone: null,
      supportHours: null,
      address: null,
    };
    await prisma.siteSetting.create({ data: { key: 'contact', value } });
    expect((await send()).status).toBe(201);
    await vi.waitFor(() => expect(inbox).toHaveLength(1), { timeout: 5000 });
    expect(inbox[0]!.to).toBe('help@example.test');
    expect(inbox[0]!.body).toMatch(/Reply-To: .*<priya@example\.test>/);
    expect(inbox[0]!.body).toContain('Where is my receipt?');
  });

  it('are kept even when there is no support address yet', async () => {
    expect((await send()).status).toBe(201);
    await settle();
    expect(inbox).toHaveLength(0);
    expect(await prisma.contactMessage.count()).toBe(1);
  });
});

describe('Announcement emails', () => {
  const person = (email: string, over = {}) =>
    prisma.user.create({
      data: {
        email,
        fullName: 'Test Learner',
        passwordHash: 'unused',
        status: 'active',
        emailVerifiedAt: new Date(),
        ...over,
      },
    });
  const announce = () =>
    prisma.$transaction(async (tx) =>
      publish(
        tx,
        await tx.announcement.create({
          data: { title: 'New <b>course</b>', body: 'Line one\n\nLine two', sendEmail: true },
        }),
      ),
    );

  it('go once to verified learners who want them', async () => {
    await person(EMAIL);
    await person('no-thanks@example.test', { announcementEmails: false });
    await person('unverified@example.test', { status: 'pending', emailVerifiedAt: null });
    const leaving = await person('changed-mind@example.test');
    await announce();
    expect(await prisma.notification.count()).toBe(4);
    await prisma.user.update({ where: { id: leaving.id }, data: { announcementEmails: false } });

    await Promise.all([sendDueEmails(), sendDueEmails()]);
    await sendDueEmails();
    expect(inbox.map((mail) => mail.to)).toEqual([EMAIL]);
    expect(inbox[0]!.body).toContain('http://localhost:3000/notifications');
    expect(inbox[0]!.body).toContain('New &lt;b&gt;course&lt;/b&gt;');
    expect(await prisma.notification.count({ where: { emailedAt: { not: null } } })).toBe(1);
    expect(await prisma.notification.count({ where: { emailDueAt: { not: null } } })).toBe(0);
  });

  it('about a purchase are sent even when announcements are turned off', async () => {
    const buyer = await person(EMAIL, { announcementEmails: false });
    const unverified = await person('new@example.test', { emailVerifiedAt: null });
    const message = {
      title: "You're enrolled: Course",
      body: 'We received your payment.',
      link: '/orders/1',
      linkLabel: 'View receipt',
    };
    await prisma.$transaction(async (tx) => {
      await notify(tx, buyer.id, message);
      await notify(tx, unverified.id, message);
    });
    await sendDueEmails();
    expect(inbox.map((mail) => mail.to)).toEqual([EMAIL]);
    expect(inbox[0]!.body).toContain('http://localhost:3000/orders/1');
    expect(inbox[0]!.body).toContain('View receipt');
    expect(inbox[0]!.body).not.toContain('/settings');
  });

  it('are tried again after a failure, but not for ever', async () => {
    await person(EMAIL);
    await announce();
    refuseMail = true;
    try {
      for (let attempt = 1; attempt <= 5; attempt++) {
        await sendDueEmails();
        const row = await prisma.notification.findFirstOrThrow();
        expect([row.emailAttempts, row.emailedAt]).toEqual([attempt, null]);
        expect(row.emailDueAt === null).toBe(attempt === 5);
        if (row.emailDueAt) {
          expect(row.emailDueAt.getTime()).toBeGreaterThan(Date.now());
          await prisma.notification.updateMany({ data: { emailDueAt: new Date(0) } });
        }
      }
    } finally {
      refuseMail = false;
    }
    expect(inbox).toHaveLength(0);
  });
});
