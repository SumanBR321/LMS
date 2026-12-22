import crypto from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { UserRole } from '@prisma/client';
import { createApp } from '../app.js';
import { prisma } from '../db/prisma.js';
import { generateOpaqueToken, hashPassword, hashToken, signAccessToken } from '../lib/crypto.js';

const app = createApp();
const CSRF = 'test-csrf-token';
const PRICE = 49900n;

beforeEach(async () => {
  await prisma.$executeRaw`TRUNCATE "User", "Course", "Bundle", "Coupon", "WebhookEvent", "AuditLog" CASCADE`;
});
afterAll(() => prisma.$disconnect());

/** Makes one Prisma method fail while `run` executes. vi.spyOn cannot restore methods on Prisma's proxies. */
async function withFailing<T extends object, R>(target: T, method: keyof T, run: () => Promise<R>) {
  const original = target[method];
  target[method] = (() => Promise.reject(new Error('simulated db failure'))) as T[keyof T];
  try {
    return await run();
  } finally {
    target[method] = original;
  }
}

async function createUser(
  overrides: { emailVerifiedAt?: null; role?: UserRole; mustChangePassword?: boolean; passwordHash?: string } = {},
) {
  return prisma.user.create({
    data: {
      email: `${crypto.randomUUID()}@example.test`,
      fullName: 'Test User',
      passwordHash: 'unused',
      status: 'active',
      emailVerifiedAt: new Date(),
      ...overrides,
    },
  });
}

function cookiesFor(user: { id: string; role: UserRole }) {
  const token = signAccessToken({ sub: user.id, role: user.role, sid: crypto.randomUUID() });
  return `access_token=${token}; csrf_token=${CSRF}`;
}

async function createCourse(status: 'draft' | 'published' = 'published') {
  return prisma.course.create({
    data: { slug: crypto.randomUUID(), title: 'Course', pricePaise: PRICE, status },
  });
}

async function createLesson(courseId: string, isFreePreview = false) {
  const module = await prisma.module.create({ data: { courseId, title: 'Module', position: 1 } });
  return prisma.lesson.create({
    data: { moduleId: module.id, title: 'Lesson', position: 1, isFreePreview },
  });
}

async function createOrder(userId: string, itemId: string, itemType = 'course') {
  return prisma.order.create({
    data: {
      userId,
      subtotalPaise: PRICE,
      totalPaise: PRICE,
      razorpayOrderId: `order_${crypto.randomUUID()}`,
      idempotencyKey: crypto.randomUUID(),
      items: { create: { itemType, itemId, pricePaise: PRICE } },
    },
  });
}

function sendWebhook(
  orderId: string,
  opts: {
    event?: string;
    eventId?: string;
    paymentId?: string;
    amount?: number;
    currency?: string;
    tamper?: boolean;
  } = {},
) {
  const body = JSON.stringify({
    event: opts.event ?? 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: opts.paymentId ?? 'pay_1',
          order_id: orderId,
          amount: opts.amount ?? Number(PRICE),
          currency: opts.currency ?? 'INR',
          method: 'upi',
        },
      },
    },
  });
  const signature = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(body)
    .digest('hex');
  return request(app)
    .post('/api/v1/webhooks/razorpay')
    .set('Content-Type', 'application/json')
    .set('X-Razorpay-Signature', signature)
    .set('X-Razorpay-Event-Id', opts.eventId ?? crypto.randomUUID())
    .send(opts.tamper ? body.replace('INR', 'USD') : body);
}

async function orderFixture() {
  const user = await createUser();
  const course = await createCourse();
  const order = await createOrder(user.id, course.id);
  return { user, course, order, rzp: order.razorpayOrderId! };
}

const orderStatus = async (id: string) =>
  (await prisma.order.findUniqueOrThrow({ where: { id } })).status;

describe('Razorpay webhook enrollment', () => {
  it('enrolls the buyer once when the same event is replayed', async () => {
    const { order, rzp } = await orderFixture();
    const first = await sendWebhook(rzp, { eventId: 'evt_1' });
    const replay = await sendWebhook(rzp, { eventId: 'evt_1' });

    expect(first.body.outcome).toBe('processed');
    expect(replay.body.outcome).toBe('duplicate');
    expect(await orderStatus(order.id)).toBe('paid');
    expect(await prisma.enrollment.count()).toBe(1);
    expect(await prisma.payment.count()).toBe(1);
  });

  it('processes the retry when the first attempt crashed part-way', async () => {
    const { order, rzp } = await orderFixture();
    const failed = await withFailing(prisma, '$transaction', async () =>
      sendWebhook(rzp, { eventId: 'evt_1' }),
    );
    expect(failed.status).toBe(500);
    expect(await prisma.enrollment.count()).toBe(0);

    const retry = await sendWebhook(rzp, { eventId: 'evt_1' });
    expect(retry.body.outcome).toBe('processed');
    expect(await orderStatus(order.id)).toBe('paid');
    expect(await prisma.enrollment.count()).toBe(1);
  });

  it('handles payment.captured and order.paid arriving together', async () => {
    const { rzp } = await orderFixture();
    const results = await Promise.all([
      sendWebhook(rzp),
      sendWebhook(rzp, { event: 'order.paid' }),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(await prisma.payment.count()).toBe(1);
    expect(await prisma.enrollment.count()).toBe(1);
  });

  it.each([
    ['amount', { amount: 100 }],
    ['currency', { currency: 'USD' }],
  ])('flags a wrong %s and does not enroll', async (_name, opts) => {
    const { order, rzp } = await orderFixture();
    const res = await sendWebhook(rzp, { ...opts, eventId: 'evt_1' });
    expect(res.body.outcome).toBe('flagged');
    expect(await orderStatus(order.id)).toBe('created');
    expect(await prisma.enrollment.count()).toBe(0);
    const event = await prisma.webhookEvent.findUniqueOrThrow({ where: { eventId: 'evt_1' } });
    expect(event.status).toBe('failed');
  });

  it('rejects a body changed after signing and stores nothing', async () => {
    const { rzp } = await orderFixture();
    expect((await sendWebhook(rzp, { tamper: true })).status).toBe(401);
    expect(await prisma.webhookEvent.count()).toBe(0);
  });

  it('does not let a late payment.failed undo a paid order', async () => {
    const { order, rzp } = await orderFixture();
    await sendWebhook(rzp);
    await sendWebhook(rzp, { event: 'payment.failed', paymentId: 'pay_0' });
    expect(await orderStatus(order.id)).toBe('paid');
  });

  it('enrolls when a retry succeeds after an earlier failure', async () => {
    const { order, rzp } = await orderFixture();
    await sendWebhook(rzp, { event: 'payment.failed', paymentId: 'pay_0' });
    expect(await orderStatus(order.id)).toBe('failed');
    await sendWebhook(rzp);
    expect(await orderStatus(order.id)).toBe('paid');
    expect(await prisma.enrollment.count()).toBe(1);
  });

  it('does not restore revoked access when a late event repeats the payment', async () => {
    const { order, rzp } = await orderFixture();
    await sendWebhook(rzp);
    await prisma.enrollment.updateMany({ data: { status: 'revoked' } });
    await prisma.order.update({ where: { id: order.id }, data: { status: 'refunded' } });

    await sendWebhook(rzp, { event: 'order.paid' });
    expect(await orderStatus(order.id)).toBe('refunded');
    expect((await prisma.enrollment.findFirstOrThrow()).status).toBe('revoked');
  });

  it('enrolls every course in a bundle', async () => {
    const user = await createUser();
    const courses = [await createCourse(), await createCourse()];
    const bundle = await prisma.bundle.create({
      data: {
        slug: 'bundle',
        title: 'Bundle',
        pricePaise: PRICE,
        status: 'published',
        courses: { create: courses.map((c) => ({ courseId: c.id })) },
      },
    });
    const order = await createOrder(user.id, bundle.id, 'bundle');
    await sendWebhook(order.razorpayOrderId!);
    expect(await prisma.enrollment.count({ where: { userId: user.id, source: 'bundle' } })).toBe(2);
  });
});

describe('Orders', () => {
  const post = (cookie: string, path: string, body: object) =>
    request(app)
      .post(`/api/v1${path}`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', CSRF)
      .set('Idempotency-Key', crypto.randomUUID())
      .send(body);

  it('does not grant access from the browser payment callback', async () => {
    const { user, order, rzp } = await orderFixture();
    const signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${rzp}|pay_1`)
      .digest('hex');
    const res = await post(cookiesFor(user), `/orders/${order.id}/verify`, {
      razorpay_payment_id: 'pay_1',
      razorpay_signature: signature,
    });
    expect(res.status).toBe(200);
    expect(await orderStatus(order.id)).toBe('pending');
    expect(await prisma.enrollment.count()).toBe(0);
  });

  it("hides another learner's order", async () => {
    const { order } = await orderFixture();
    const res = await request(app)
      .get(`/api/v1/orders/${order.id}`)
      .set('Cookie', cookiesFor(await createUser()));
    expect(res.status).toBe(404);
  });

  it('refuses checkout until the email is verified', async () => {
    const cookie = cookiesFor(await createUser({ emailVerifiedAt: null }));
    const course = await createCourse();
    const res = await post(cookie, '/orders', { itemType: 'course', itemId: course.id });
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('refuses a client-supplied price and a zero total', async () => {
    const cookie = cookiesFor(await createUser());
    const course = await createCourse();
    const item = { itemType: 'course', itemId: course.id };
    expect((await post(cookie, '/orders', { ...item, totalPaise: 1 })).status).toBe(400);

    await prisma.coupon.create({ data: { code: 'FREE', type: 'percent', value: 100 } });
    const free = await post(cookie, '/orders', { ...item, couponCode: 'FREE' });
    expect(free.body.error.code).toBe('ZERO_TOTAL_UNSUPPORTED');
    expect(await prisma.order.count()).toBe(0);
  });
});

describe('Sessions and roles', () => {
  it('blocks learners, suspended users and unchanged seed passwords from admin routes', async () => {
    const dashboard = (cookie: string) =>
      request(app).get('/api/v1/admin/dashboard').set('Cookie', cookie);

    expect((await dashboard(cookiesFor(await createUser()))).status).toBe(403);

    const seeded = await createUser({ role: 'admin', mustChangePassword: true });
    expect((await dashboard(cookiesFor(seeded))).body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const admin = await createUser({ role: 'admin' });
    expect((await dashboard(cookiesFor(admin))).status).toBe(200);
    await prisma.user.update({ where: { id: admin.id }, data: { status: 'suspended' } });
    expect((await dashboard(cookiesFor(admin))).status).toBe(403);
  });

  it('changes the password, clears the flag and ends every session', async () => {
    const user = await createUser({
      role: 'admin',
      mustChangePassword: true,
      passwordHash: await hashPassword('old-password-1'),
    });
    await seedRefreshToken(user.id);
    const change = (currentPassword: string, csrf = CSRF) =>
      request(app)
        .post('/api/v1/auth/change-password')
        .set('Cookie', cookiesFor(user))
        .set('X-CSRF-Token', csrf)
        .send({ currentPassword, newPassword: 'new-password-1' });

    expect((await change('old-password-1', 'wrong')).status).toBe(403);
    expect((await change('not-the-password')).status).toBe(400);
    expect((await change('old-password-1')).status).toBe(200);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).mustChangePassword,
    ).toBe(false);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
  });

  async function seedRefreshToken(userId: string) {
    const raw = generateOpaqueToken();
    await prisma.refreshToken.create({
      data: {
        userId,
        familyId: crypto.randomUUID(),
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    return raw;
  }

  const refresh = (raw: string) =>
    request(app).post('/api/v1/auth/refresh').set('Cookie', `refresh_token=${raw}`);

  it('revokes the whole family when a rotated refresh token is reused', async () => {
    const raw = await seedRefreshToken((await createUser()).id);
    expect((await refresh(raw)).status).toBe(200);
    expect((await refresh(raw)).body.error.code).toBe('TOKEN_REUSE_DETECTED');
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
  });

  it('never rotates one refresh token into two live sessions', async () => {
    const raw = await seedRefreshToken((await createUser()).id);
    const results = await Promise.all([refresh(raw), refresh(raw), refresh(raw)]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBeLessThanOrEqual(1);
  });

  it('returns an error instead of hanging when the database fails during auth', async () => {
    const cookie = cookiesFor(await createUser());
    const res = await withFailing(prisma.user, 'findUnique', async () =>
      request(app).get('/api/v1/auth/me').set('Cookie', cookie),
    );
    expect(res.status).toBe(500);
  });
});

describe('Lesson access', () => {
  const playback = (cookie: string, lessonId: string) =>
    request(app)
      .post(`/api/v1/lessons/${lessonId}/playback`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', CSRF);

  it('requires enrollment, and never plays lessons of unpublished courses', async () => {
    const cookie = cookiesFor(await createUser());
    const paid = await createLesson((await createCourse()).id);
    const draftPreview = await createLesson((await createCourse('draft')).id, true);
    const preview = await createLesson((await createCourse()).id, true);

    expect((await playback(cookie, paid.id)).status).toBe(403);
    expect((await playback(cookie, draftPreview.id)).status).toBe(404);
    expect((await playback(cookie, preview.id)).status).toBe(200);
  });

  it('keeps a lesson completed when it is rewatched', async () => {
    const user = await createUser();
    const course = await createCourse();
    const lesson = await createLesson(course.id);
    await prisma.enrollment.create({ data: { userId: user.id, courseId: course.id } });
    await prisma.lessonProgress.create({
      data: { userId: user.id, lessonId: lesson.id, status: 'completed' },
    });
    const res = await request(app)
      .put(`/api/v1/lessons/${lesson.id}/progress`)
      .set('Cookie', cookiesFor(user))
      .set('X-CSRF-Token', CSRF)
      .send({ watchedSeconds: 5, lastPositionSec: 5 });
    expect(res.body.progress.status).toBe('completed');
  });
});
