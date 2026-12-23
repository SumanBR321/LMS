import crypto from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Prisma, UserRole } from '@prisma/client';
import { toCsv } from '@jaskron/shared';
import { createApp } from '../app.js';
import { prisma } from '../db/prisma.js';
import { authLimiter, contactLimiter, defaultApiLimiter } from '../middleware/rateLimit.js';
import { applyPriceChanges } from '../modules/admin/price-changes.routes.js';
import { countLoginAttempt } from '../modules/auth/login-throttle.js';
import { sendSessionReminders } from '../modules/learning/session-reminders.js';
import { publishDue } from '../modules/notifications/announcement.service.js';
import { generateOpaqueToken, hashPassword, hashToken, signAccessToken } from '../lib/crypto.js';

const app = createApp();
const CSRF = 'test-csrf-token';
const PRICE = 49900n;

/** Tests share one address, so without this they would use up each other's request limit. */
function resetLimits() {
  for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) {
    defaultApiLimiter.resetKey(ip);
    contactLimiter.resetKey(ip);
    authLimiter.resetKey(ip);
  }
}

beforeEach(async () => {
  resetLimits();
  await prisma.$executeRaw`TRUNCATE "User", "Category", "Course", "Bundle", "Coupon", "WebhookEvent", "AuditLog", "Announcement", "SiteSetting", "ContactMessage",
    "LoginThrottle" CASCADE`;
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

async function createOrder(
  userId: string,
  itemId: string,
  itemType = 'course',
  courseIds = itemType === 'course' ? [itemId] : [],
) {
  return prisma.order.create({
    data: {
      userId,
      subtotalPaise: PRICE,
      totalPaise: PRICE,
      razorpayOrderId: `order_${crypto.randomUUID()}`,
      idempotencyKey: crypto.randomUUID(),
      items: { create: { itemType, itemId, title: 'Course', courseIds, pricePaise: PRICE } },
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
    expect(await prisma.notification.findMany()).toMatchObject([
      { title: "You're enrolled: Course", link: `/orders/${order.id}`, emailDueAt: null },
    ]);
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

  it('gives time-limited access when the course has a limit, and never shortens it', async () => {
    const { user, course, rzp } = await orderFixture();
    await prisma.course.update({ where: { id: course.id }, data: { accessDays: 30 } });
    await sendWebhook(rzp);
    const daysLeft = async () => {
      const { expiresAt } = await prisma.enrollment.findFirstOrThrow({ where: { userId: user.id } });
      return expiresAt && Math.round((expiresAt.getTime() - Date.now()) / 86_400_000);
    };
    expect(await daysLeft()).toBe(30);

    const buyAgain = async (paymentId: string) =>
      sendWebhook((await createOrder(user.id, course.id)).razorpayOrderId!, { paymentId });
    await buyAgain('pay_2');
    expect(await daysLeft()).toBe(60);

    await prisma.enrollment.updateMany({ data: { expiresAt: null } });
    await buyAgain('pay_3');
    expect(await daysLeft()).toBeNull();
  });

  it('enrolls the courses a bundle had when it was ordered, not later ones', async () => {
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
    const { body } = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', cookiesFor(user))
      .set('X-CSRF-Token', CSRF)
      .set('Idempotency-Key', 'bundle')
      .send({ itemType: 'bundle', itemId: bundle.id });
    // The bundle is changed before the payment arrives.
    const added = await createCourse();
    await prisma.bundleCourse.deleteMany({ where: { courseId: courses[0]!.id } });
    await prisma.bundleCourse.create({ data: { bundleId: bundle.id, courseId: added.id } });

    await sendWebhook(body.order.razorpayOrderId);
    const enrolled = await prisma.enrollment.findMany({ where: { userId: user.id, source: 'bundle' } });
    expect(enrolled.map((e) => e.courseId).sort()).toEqual(courses.map((c) => c.id).sort());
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

  it('lists only their own orders, without internal fields', async () => {
    const { user, course, order } = await orderFixture();
    await orderFixture();
    const list = (query = '') =>
      request(app).get(`/api/v1/orders${query}`).set('Cookie', cookiesFor(user));
    expect((await request(app).get('/api/v1/orders')).status).toBe(401);

    const res = await list();
    expect(res.body).toMatchObject({ total: 1, orders: [{ id: order.id, number: order.number }] });
    expect(Object.keys(res.body.orders[0]).sort()).toEqual(
      [
        'id', 'number', 'status', 'createdAt', 'items',
        'subtotalPaise', 'discountPaise', 'taxPaise', 'totalPaise',
      ].sort(),
    );
    await createOrder(user.id, course.id);
    const second = (await list('?page=2&pageSize=1')).body;
    expect([second.total, second.orders[0].id]).toEqual([2, order.id]);
    expect((await list('?pageSize=1000')).status).toBe(400);
  });

  it('keeps the name and price on a receipt when the course changes later', async () => {
    const user = await createUser();
    const course = await createCourse();
    const bought = await post(cookiesFor(user), '/orders', { itemType: 'course', itemId: course.id });
    const { id } = bought.body.order;
    await sendWebhook(bought.body.order.razorpayOrderId, { paymentId: 'pay_receipt' });
    await prisma.course.update({
      where: { id: course.id },
      data: { title: 'Renamed', pricePaise: 1n },
    });

    const receipt = (path: string) =>
      request(app).get(`/api/v1/orders/${path}`).set('Cookie', cookiesFor(user));
    expect((await receipt(id)).body).toMatchObject({
      order: {
        status: 'paid',
        totalPaise: Number(PRICE),
        items: [{ title: 'Course', pricePaise: Number(PRICE) }],
        buyer: { fullName: user.fullName, email: user.email },
        payment: { razorpayPaymentId: 'pay_receipt', method: 'upi' },
      },
      seller: { supportEmail: null, address: null },
    });
    expect((await receipt('not-an-id')).status).toBe(400);
  });

  it('refuses checkout until the email is verified', async () => {
    const cookie = cookiesFor(await createUser({ emailVerifiedAt: null }));
    const course = await createCourse();
    const res = await post(cookie, '/orders', { itemType: 'course', itemId: course.id });
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('refuses to sell a course the learner already has', async () => {
    const user = await createUser();
    const course = await createCourse();
    const buy = () => post(cookiesFor(user), '/orders', { itemType: 'course', itemId: course.id });
    const { id } = await prisma.enrollment.create({ data: { userId: user.id, courseId: course.id } });
    expect((await buy()).body.error.code).toBe('ALREADY_ENROLLED');
    await prisma.enrollment.update({ where: { id }, data: { expiresAt: new Date(0) } });
    expect((await buy()).status).toBe(201);
  });

  it('refuses a client-supplied price and a zero total', async () => {
    const cookie = cookiesFor(await createUser());
    const course = await createCourse();
    const item = { itemType: 'course', itemId: course.id };
    expect((await post(cookie, '/orders', { ...item, totalPaise: 1 })).status).toBe(400);

    await prisma.coupon.create({ data: { code: 'FREE', type: 'percent', value: 100 } });
    const free = await post(cookie, '/orders', { ...item, couponCode: 'FREE' });
    expect(free.body.error.code).toBe('INVALID_COUPON');
    await prisma.course.update({ where: { id: course.id }, data: { pricePaise: 0n } });
    expect((await post(cookie, '/orders', item)).body.error.code).toBe('ZERO_TOTAL_UNSUPPORTED');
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

describe('Public catalog', () => {
  /** One paid, one free, one draft and one deleted course, all in one category. */
  async function createCatalog() {
    const slug = crypto.randomUUID();
    const instructor = await createUser({ role: 'instructor' });
    const base = { category: { create: { slug, name: `Category ${slug}` } } };
    const connect = { category: { connect: { slug } } };
    const paid = await prisma.course.create({
      data: {
        ...base,
        slug: `${slug}-paid`,
        title: 'Paid course',
        status: 'published',
        level: 'Advanced',
        pricePaise: PRICE,
        compareAtPaise: PRICE * 2n,
        instructor: { connect: { id: instructor.id } },
      },
    });
    const hidden = { ...connect, title: 'Hidden course', pricePaise: PRICE };
    const free = await prisma.course.create({
      data: { ...connect, slug: `${slug}-free`, title: 'Free course', status: 'published', pricePaise: 0n, compareAtPaise: 0n },
    });
    const draft = await prisma.course.create({ data: { ...hidden, slug: `${slug}-draft` } });
    const deleted = await prisma.course.create({
      data: { ...hidden, slug: `${slug}-deleted`, status: 'published', deletedAt: new Date() },
    });
    return { slug, paid, free, draft, deleted };
  }
  const list = (query = '') => request(app).get(`/api/v1/courses${query}`);
  const titles = (res: { body: { courses: { title: string }[] } }) => res.body.courses.map((c) => c.title);

  it('lists, filters and sorts published courses only', async () => {
    const { slug } = await createCatalog();
    expect(titles(await list('?sort=price-asc'))).toEqual(['Free course', 'Paid course']);
    expect(titles(await list('?sort=price-desc'))).toEqual(['Paid course', 'Free course']);
    expect(titles(await list('?price=free'))).toEqual(['Free course']);
    expect(titles(await list('?level=Advanced&level=Intermediate'))).toEqual(['Paid course']);
    expect(titles(await list('?q=PAID'))).toEqual(['Paid course']);
    expect(titles(await list('?q=test%20user'))).toEqual(['Paid course']);
    expect(titles(await list(`?category=${slug}`))).toHaveLength(2);
    expect(titles(await list('?category=unknown'))).toEqual([]);

    const { body } = await request(app).get('/api/v1/categories');
    expect(body.categories).toContainEqual(expect.objectContaining({ slug, courseCount: 2 }));
  });

  it('pages through courses without repeats', async () => {
    await createCatalog();
    const first = await list('?pageSize=1');
    const second = await list('?pageSize=1&page=2');
    expect(first.body).toMatchObject({ total: 2, page: 1, pageSize: 1 });
    expect(titles(first)).not.toEqual(titles(second));
    expect(titles(await list('?pageSize=1&page=3'))).toEqual([]);
  });

  it('puts courses with the most enrollments first by default', async () => {
    const { paid } = await createCatalog();
    const learner = await createUser();
    await prisma.enrollment.create({
      data: { userId: learner.id, courseId: paid.id, source: 'admin_grant' },
    });
    expect(titles(await list())).toEqual(['Paid course', 'Free course']);
  });

  it.each(['?sort=password', '?level=Expert', '?page=0', '?pageSize=1000', '?q[a]=b'])(
    'rejects the invalid query %s',
    async (query) => {
      expect((await list(query)).status).toBe(400);
    },
  );

  it('shows course details without internal fields', async () => {
    const { paid, free, draft, deleted } = await createCatalog();
    await createLesson(paid.id, true);
    const { body } = await request(app).get(`/api/v1/courses/${paid.slug}`);
    expect(body.course).toMatchObject({
      pricePaise: Number(PRICE),
      compareAtPaise: Number(PRICE) * 2,
      instructorName: 'Test User',
      isNew: true,
      modules: [{ title: 'Module', lessons: [{ title: 'Lesson', isFreePreview: true }] }],
    });
    for (const field of ['instructorId', 'deletedAt', 'status', 'thumbnailKey', 'instructor']) {
      expect(body.course).not.toHaveProperty(field);
    }
    expect(JSON.stringify(body)).not.toMatch(/videoAssetId|"body"|@example\.test/);

    const freeCourse = (await request(app).get(`/api/v1/courses/${free.slug}`)).body.course;
    expect(freeCourse).toMatchObject({ compareAtPaise: null, instructorName: null });
    for (const { slug } of [draft, deleted]) {
      expect((await request(app).get(`/api/v1/courses/${slug}`)).status).toBe(404);
    }
  });

  it('hides unavailable courses in bundles, and bundles with nothing left', async () => {
    const { paid, draft } = await createCatalog();
    const createBundle = (slug: string, courseIds: string[]) =>
      prisma.bundle.create({
        data: {
          slug,
          title: slug,
          pricePaise: PRICE,
          status: 'published',
          courses: { create: courseIds.map((courseId) => ({ courseId })) },
        },
      });
    await createBundle('mixed', [paid.id, draft.id]);
    const empty = await createBundle('empty', [draft.id]);

    const { body } = await request(app).get('/api/v1/bundles');
    expect(body.bundles.map((b: { slug: string }) => b.slug)).toEqual(['mixed']);
    expect(titles({ body: (await request(app).get('/api/v1/bundles/mixed')).body.bundle })).toEqual([
      'Paid course',
    ]);
    expect((await request(app).get('/api/v1/bundles/empty')).status).toBe(404);

    const order = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', cookiesFor(await createUser()))
      .set('X-CSRF-Token', CSRF)
      .set('Idempotency-Key', crypto.randomUUID())
      .send({ itemType: 'bundle', itemId: empty.id });
    expect(order.status).toBe(404);
  });
});

describe('Request limits', () => {
  it('counts signed-in people one by one, and made-up tokens by address', async () => {
    const [first, second] = [cookiesFor(await createUser()), cookiesFor(await createUser())];
    const get = (cookie: string) => request(app).get('/api/v1/me/sessions').set('Cookie', cookie);
    const left = async (cookie: string) =>
      Number(/remaining=(\d+)/.exec((await get(cookie)).get('RateLimit') ?? '')?.[1]);
    expect([await left(first), await left(first), await left(second)]).toEqual([119, 118, 119]);
    const forged = `${first.split(';')[0]!.slice(0, -4)}AAAA`;
    expect([await left(forged), await left('access_token=x')]).toEqual([119, 118]);
  });
});

describe('Login lockout', () => {
  const PASSWORD = 'a-good-password';
  /** Without the limit per address, so only the limit per account can stop it. */
  const logIn = (email: string, password: string) => {
    authLimiter.resetKey('::ffff:127.0.0.1');
    authLimiter.resetKey('127.0.0.1');
    return request(app).post('/api/v1/auth/login').send({ email, password });
  };
  const newUser = async () => createUser({ passwordHash: await hashPassword(PASSWORD) });

  it('locks after five wrong passwords, the same for addresses without an account', async () => {
    const { email } = await newUser();
    for (const target of [email, 'nobody@example.test']) {
      for (let i = 0; i < 5; i++) expect((await logIn(target, 'wrong')).status).toBe(401);
      const locked = await logIn(target, PASSWORD);
      expect([locked.status, locked.body.error.code]).toEqual([429, 'LOGIN_LOCKED']);
    }
    // When the time is over, the right password works and clears the count.
    await prisma.loginThrottle.updateMany({ data: { lockedUntil: new Date(0) } });
    expect((await logIn(email, PASSWORD)).status).toBe(200);
    expect(await prisma.loginThrottle.count()).toBe(1);
  });

  it('counts guesses that arrive at the same moment', async () => {
    const { email } = await newUser();
    const results = await Promise.all(Array.from({ length: 12 }, () => logIn(email, 'wrong')));
    expect(results.filter((r) => r.status === 401)).toHaveLength(5);
  });

  it('locks longer every time, up to 15 minutes', async () => {
    const minutes = [];
    for (let i = 0; i < 11; i++) {
      await countLoginAttempt('someone@example.test');
      const { lockedUntil } = await prisma.loginThrottle.findFirstOrThrow();
      if (lockedUntil) minutes.push(Math.round((lockedUntil.getTime() - Date.now()) / 60_000));
      await prisma.loginThrottle.updateMany({ data: { lockedUntil: null } });
    }
    expect(minutes).toEqual([1, 2, 4, 8, 15, 15, 15]);
  });
});

describe('Own profile and sessions', () => {
  /** Signs in through the API so the cookies and session rows are the real ones. */
  async function signIn(user: { email: string }, device: string) {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', device)
      .send({ email: user.email, password: 'a-good-password' });
    const cookies = (res.get('Set-Cookie') ?? []).map((c) => c.split(';')[0]!);
    const csrf = cookies.find((c) => c.startsWith('csrf_token='))!.split('=')[1]!;
    return (method: 'get' | 'put' | 'delete' | 'post', path: string) =>
      request(app)[method](`/api/v1${path}`)
        .set('Cookie', cookies.join('; '))
        .set('X-CSRF-Token', csrf);
  }
  const createLoginUser = async () =>
    createUser({ passwordHash: await hashPassword('a-good-password') });
  const devices = (res: { body: { sessions: { userAgent: string; current: boolean }[] } }) =>
    res.body.sessions.map((s) => [s.userAgent, s.current]);

  it('requires a session', async () => {
    expect((await request(app).get('/api/v1/me/sessions')).status).toBe(401);
    expect((await request(app).put('/api/v1/me/profile').send({})).status).toBe(401);
  });

  it('lists devices and signs out only the others', async () => {
    const user = await createLoginUser();
    const laptop = await signIn(user, 'laptop');
    const phone = await signIn(user, 'phone');
    const list = await laptop('get', '/me/sessions');
    expect(list.get('Cache-Control')).toBe('no-store');
    expect(devices(list)).toEqual([
      ['phone', false],
      ['laptop', true],
    ]);

    expect((await laptop('delete', '/me/sessions')).status).toBe(204);
    expect(devices(await laptop('get', '/me/sessions'))).toEqual([['laptop', true]]);
    expect((await phone('post', '/auth/refresh')).status).toBe(401);
    expect((await laptop('post', '/auth/refresh')).status).toBe(200);
  });

  it("cannot see or end another user's session", async () => {
    const owner = await signIn(await createLoginUser(), 'owner');
    const other = await signIn(await createLoginUser(), 'other');
    const [target] = (await owner('get', '/me/sessions')).body.sessions;

    expect(devices(await other('get', '/me/sessions'))).toEqual([['other', true]]);
    expect((await other('delete', `/me/sessions/${target.id}`)).status).toBe(404);
    expect((await other('delete', '/me/sessions/not-an-id')).status).toBe(400);
    expect((await owner('delete', `/me/sessions/${target.id}`)).status).toBe(204);
    expect((await owner('post', '/auth/refresh')).status).toBe(401);
  });

  it('records a deletion request only with the password, and lets the learner take it back', async () => {
    const user = await createLoginUser();
    const as = await signIn(user, 'laptop');
    const ask = (password: string) => as('post', '/me/deletion-request').send({ password });
    const requestedAt = async () => (await as('get', '/auth/me')).body.user.deletionRequestedAt;

    expect((await request(app).post('/api/v1/me/deletion-request').send({})).status).toBe(401);
    expect((await ask('wrong-password')).status).toBe(400);
    expect(await requestedAt()).toBeNull();

    expect((await ask('a-good-password')).status).toBe(200);
    expect(await requestedAt()).not.toBeNull();
    const admin = await signInAdmin();
    expect((await admin.get('/dashboard')).body.deletionRequests).toBe(1);
    expect((await admin.get('/students?status=leaving')).body.students).toMatchObject([
      { id: user.id },
    ]);

    expect((await as('delete', '/me/deletion-request')).status).toBe(204);
    expect(await requestedAt()).toBeNull();
    expect((await admin.get('/students?status=leaving')).body.total).toBe(0);
  });

  it('updates only the name and phone', async () => {
    const user = await createLoginUser();
    const as = await signIn(user, 'laptop');
    const profile = { fullName: 'New Name', phone: '9123456780' };
    expect((await as('put', '/me/profile').send({ ...profile, role: 'admin' })).status).toBe(400);
    expect((await as('put', '/me/profile').send(profile)).status).toBe(200);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      ...profile,
      role: 'learner',
      email: user.email,
    });
  });
});

describe('Learning', () => {
  const as = (user: { id: string; role: UserRole }) => {
    const send = (method: 'get' | 'post', path: string) =>
      request(app)[method](`/api/v1${path}`)
        .set('Cookie', cookiesFor(user))
        .set('X-CSRF-Token', CSRF);
    return { get: (path: string) => send('get', path), post: (path: string) => send('post', path) };
  };
  const createFreeCourse = (data: Partial<{ accessDays: number; status: 'draft' }> = {}) =>
    prisma.course.create({
      data: { slug: crypto.randomUUID(), title: 'Free', pricePaise: 0n, status: 'published', ...data },
    });
  const enroll = (userId: string, courseId: string, data = {}) =>
    prisma.enrollment.create({ data: { userId, courseId, ...data } });

  it('requires a session and a CSRF token', async () => {
    const { id } = await createFreeCourse();
    for (const path of ['/me/enrollments', '/me/dashboard', '/me/live-sessions']) {
      expect((await request(app).get(`/api/v1${path}`)).status).toBe(401);
    }
    expect((await request(app).post(`/api/v1/courses/${id}/enroll`)).status).toBe(401);
    const noCsrf = await request(app)
      .post(`/api/v1/courses/${id}/enroll`)
      .set('Cookie', cookiesFor(await createUser()));
    expect(noCsrf.status).toBe(403);
    expect(await prisma.enrollment.count()).toBe(0);
  });

  it('joins a free course once, even when clicked twice', async () => {
    const user = await createUser();
    const course = await createFreeCourse({ accessDays: 10 });
    const join = () => as(user).post(`/courses/${course.id}/enroll`);
    const results = await Promise.all([join(), join()]);
    expect(results.map((r) => r.status)).toEqual([204, 204]);
    const [enrollment, ...others] = await prisma.enrollment.findMany();
    expect(others).toHaveLength(0);
    expect(enrollment).toMatchObject({ userId: user.id, source: 'free', status: 'active' });
    const days = (enrollment!.expiresAt!.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeCloseTo(10, 1);
  });

  it('never gives away paid, unpublished or unknown courses', async () => {
    const learner = as(await createUser());
    const paid = await createCourse();
    const draft = await createFreeCourse({ status: 'draft' });
    expect((await learner.post(`/courses/${paid.id}/enroll`)).body.error.code).toBe('PAYMENT_REQUIRED');
    expect((await learner.post(`/courses/${draft.id}/enroll`)).status).toBe(404);
    expect((await learner.post(`/courses/${crypto.randomUUID()}/enroll`)).status).toBe(404);
    expect((await learner.post('/courses/not-an-id/enroll')).status).toBe(400);
    expect(await prisma.enrollment.count()).toBe(0);
  });

  it('requires a verified email to join', async () => {
    const course = await createFreeCourse();
    const res = await as(await createUser({ emailVerifiedAt: null })).post(`/courses/${course.id}/enroll`);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('does not restore removed access, but renews expired access', async () => {
    const user = await createUser();
    const course = await createFreeCourse();
    const { id } = await enroll(user.id, course.id, { status: 'revoked' });
    const join = () => as(user).post(`/courses/${course.id}/enroll`);
    expect((await join()).body.error.code).toBe('ENROLLMENT_BLOCKED');

    await prisma.enrollment.update({ where: { id }, data: { status: 'active', expiresAt: new Date(0) } });
    expect((await as(user).get(`/courses/${course.slug}/learn`)).status).toBe(403);
    expect((await join()).status).toBe(204);
    expect((await as(user).get(`/courses/${course.slug}/learn`)).status).toBe(200);
  });

  it('counts required lessons and finishes the course with the last one', async () => {
    const user = await createUser();
    const course = await createCourse();
    const first = await createLesson(course.id);
    const add = (title: string, position: number, isRequired = true) =>
      prisma.lesson.create({ data: { moduleId: first.moduleId, title, position, isRequired } });
    const second = await add('Second', 2);
    await add('Extra', 3, false);
    await enroll(user.id, course.id);
    const learner = as(user);

    const { body } = await learner.post(`/lessons/${first.id}/complete`);
    expect(body.progress).toMatchObject({ completedLessons: 1, totalLessons: 2, progressPct: 50 });
    expect(body.progress.resumeLesson.id).toBe(second.id);
    expect((await prisma.enrollment.findFirstOrThrow()).status).toBe('active');

    await learner.post(`/lessons/${second.id}/complete`);
    const [mine] = (await learner.get('/me/enrollments')).body.enrollments;
    expect(mine).toMatchObject({ completed: true, canLearn: true, progressPct: 100 });
    expect((await prisma.enrollment.findFirstOrThrow()).completedAt).not.toBeNull();
    expect((await learner.get('/me/dashboard')).body.stats).toEqual({
      enrolled: 1,
      completed: 1,
      progressPct: 100,
      pendingAssignments: 0,
    });
  });

  it('opens the course player to enrolled learners only, with their own progress', async () => {
    const [owner, other, stranger] = [await createUser(), await createUser(), await createUser()];
    const course = await createCourse();
    const lesson = await createLesson(course.id);
    await enroll(owner.id, course.id);
    await enroll(other.id, course.id);
    await as(owner).post(`/lessons/${lesson.id}/complete`);

    const completed = async (user: typeof owner) =>
      (await as(user).get(`/courses/${course.slug}/learn`)).body.course.modules[0].lessons[0].completed;
    expect(await completed(owner)).toBe(true);
    expect(await completed(other)).toBe(false);
    expect((await as(stranger).get(`/courses/${course.slug}/learn`)).status).toBe(403);
    expect((await as(stranger).post(`/lessons/${lesson.id}/complete`)).status).toBe(403);
    expect((await as(stranger).get('/me/enrollments')).body.enrollments).toEqual([]);

    await prisma.course.update({ where: { id: course.id }, data: { status: 'archived' } });
    expect((await as(owner).post(`/lessons/${lesson.id}/complete`)).status).toBe(404);
    expect((await as(owner).get('/me/enrollments')).body.enrollments[0].canLearn).toBe(false);
  });

  it('shares meeting links only with enrolled learners, until the session ends', async () => {
    const [owner, stranger] = [await createUser(), await createUser()];
    const course = await createCourse();
    await enroll(owner.id, course.id);
    const addSession = (title: string, minutesFromNow: number) =>
      prisma.liveSession.create({
        data: {
          courseId: course.id,
          title,
          joinUrl: 'https://meet.example.test/x',
          startsAt: new Date(Date.now() + minutesFromNow * 60_000),
        },
      });
    await addSession('Later', 600);
    await addSession('Now', -10);
    await addSession('Over', -90);

    const { sessions } = (await as(owner).get('/me/live-sessions')).body;
    expect(sessions.map((s: { title: string; isLive: boolean }) => [s.title, s.isLive])).toEqual([
      ['Now', true],
      ['Later', false],
    ]);
    expect((await as(stranger).get('/me/live-sessions')).body.sessions).toEqual([]);
  });
});

type Body = Record<string, unknown>;
const as = (user: { id: string; role: UserRole }) => {
  const send = (method: 'get' | 'post' | 'put' | 'delete') => (path: string, body?: Body) =>
    request(app)[method](`/api/v1/admin${path}`)
      .set('Cookie', cookiesFor(user))
      .set('X-CSRF-Token', CSRF)
      .send(body);
  return { get: send('get'), post: send('post'), put: send('put'), delete: send('delete') };
};
const signInAdmin = async () => as(await createUser({ role: 'admin' }));
const actions = async () =>
  (await prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } })).map((l) => l.action);

describe('Admin courses', () => {
  const details = (over: Body = {}): Body => ({
    title: 'Edited',
    slug: 'edited',
    summary: ' Short ',
    description: '',
    categoryId: null,
    instructorId: null,
    level: 'Advanced',
    language: 'English',
    outcomes: ['One'],
    requirements: [],
    pricePaise: 100000,
    compareAtPaise: 200000,
    certificateEnabled: true,
    accessDays: null,
    ...over,
  });
  const lesson = (over: Body = {}): Body => ({
    title: 'Lesson one',
    type: 'text',
    durationSec: 60,
    isFreePreview: false,
    isRequired: true,
    body: 'Hello',
    ...over,
  });
  type Modules = { id: string; title: string; lessons: { id: string; title: string; body: string | null }[] }[];

  it('refuses everyone but administrators', async () => {
    const course = await createCourse();
    const first = await createLesson(course.id);
    const calls: ['get' | 'post' | 'put' | 'delete', string][] = [
      ['get', '/courses'],
      ['post', '/courses'],
      ['get', `/courses/${course.id}`],
      ['put', `/courses/${course.id}`],
      ['put', `/courses/${course.id}/status`],
      ['delete', `/courses/${course.id}`],
      ['post', `/courses/${course.id}/modules`],
      ['delete', `/modules/${first.moduleId}`],
      ['post', `/modules/${first.moduleId}/lessons`],
      ['delete', `/lessons/${first.id}`],
      ['get', '/categories'],
      ['post', '/categories'],
      ['get', '/instructors'],
    ];
    const [learner, instructor] = [
      as(await createUser()),
      as(await createUser({ role: 'instructor' })),
    ];
    for (const [method, path] of calls) {
      expect((await request(app)[method](`/api/v1/admin${path}`)).status, path).toBe(401);
      expect((await learner[method](path, {})).status, path).toBe(403);
      expect((await instructor[method](path, {})).status, path).toBe(403);
    }
    const admin = await createUser({ role: 'admin' });
    const noCsrf = await request(app)
      .delete(`/api/v1/admin/courses/${course.id}`)
      .set('Cookie', cookiesFor(admin));
    expect(noCsrf.status).toBe(403);
    expect(await prisma.course.count({ where: { deletedAt: null } })).toBe(1);
  });

  it('creates drafts with their own address, and logs it', async () => {
    const admin = await signInAdmin();
    const create = async (title: string) => {
      const { body } = await admin.post('/courses', { title });
      return prisma.course.findUniqueOrThrow({ where: { id: body.course.id } });
    };
    expect(await create('AI / ML Basics')).toMatchObject({ slug: 'ai-ml-basics', status: 'draft' });
    expect((await create('AI ML basics')).slug).toBe('ai-ml-basics-2');
    expect((await create('हिन्दी')).slug).toBe('course');
    expect((await admin.post('/courses', { title: 'Sneaky', status: 'published' })).status).toBe(400);
    expect(await actions()).toEqual(['course.created', 'course.created', 'course.created']);
  });

  it('saves details and rejects bad ones', async () => {
    const admin = await signInAdmin();
    const course = await createCourse('draft');
    const save = (over?: Body) => admin.put(`/courses/${course.id}`, details(over));

    expect((await save()).body.course).toMatchObject({
      slug: 'edited',
      summary: 'Short',
      description: null,
      pricePaise: 100000,
      status: 'draft',
    });
    for (const bad of [
      { slug: 'Not A Slug' },
      { slug: 'a--b' },
      { pricePaise: 1.5 },
      { pricePaise: -1 },
      { compareAtPaise: 100000 },
      { accessDays: 0 },
      { level: 'Expert' },
      { status: 'published' },
      { deletedAt: null },
    ]) {
      expect((await save(bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect((await save({ categoryId: crypto.randomUUID() })).body.error.code).toBe('INVALID_REFERENCE');
    const other = await createCourse();
    expect((await save({ slug: other.slug })).body.error.code).toBe('SLUG_TAKEN');

    // Only the save that changed something is logged, with the old and new price.
    const [log, ...rest] = await prisma.auditLog.findMany();
    expect(rest).toHaveLength(0);
    expect(log!.metadata).toMatchObject({ pricePaise: { from: Number(PRICE), to: 100000 } });
  });

  it('publishes only courses that have lessons, and keeps it that way', async () => {
    const admin = await signInAdmin();
    const course = await createCourse('draft');
    const setStatus = (status: string) => admin.put(`/courses/${course.id}/status`, { status });
    expect((await setStatus('published')).body.error.code).toBe('COURSE_HAS_NO_LESSONS');

    const only = await createLesson(course.id);
    expect((await setStatus('published')).body.course.status).toBe('published');
    expect((await request(app).get(`/api/v1/courses/${course.slug}`)).status).toBe(200);

    expect((await admin.delete(`/lessons/${only.id}`)).status).toBe(409);
    expect((await admin.delete(`/modules/${only.moduleId}`)).status).toBe(409);
    expect(await prisma.lesson.count()).toBe(1);

    await setStatus('draft');
    expect((await request(app).get(`/api/v1/courses/${course.slug}`)).status).toBe(404);
    expect((await admin.delete(`/lessons/${only.id}`)).status).toBe(200);
    expect(await actions()).toEqual(['course.published', 'course.draft', 'lesson.deleted']);
  });

  it('builds and reorders the curriculum', async () => {
    const admin = await signInAdmin();
    const course = await createCourse('draft');
    const addModule = async (title: string): Promise<Modules> =>
      (await admin.post(`/courses/${course.id}/modules`, { title })).body.modules;
    await addModule('First');
    const [first, second] = await addModule('Second');
    await admin.post(`/modules/${first!.id}/lessons`, lesson());
    const { body } = await admin.post(
      `/modules/${first!.id}/lessons`,
      lesson({ title: 'Video', type: 'video', body: 'dropped' }),
    );
    const lessons = (body.modules as Modules)[0]!.lessons;
    expect(lessons.map((l) => [l.title, l.body])).toEqual([
      ['Lesson one', 'Hello'],
      ['Video', null],
    ]);

    const order = (path: string, ids: string[]) => admin.put(`${path}/order`, { ids });
    const lessonPath = `/modules/${first!.id}/lessons`;
    const moved = await order(lessonPath, [lessons[1]!.id, lessons[0]!.id]);
    expect((moved.body.modules as Modules)[0]!.lessons[0]!.title).toBe('Video');
    const swapped = await order(`/courses/${course.id}/modules`, [second!.id, first!.id]);
    expect((swapped.body.modules as Modules).map((m) => m.title)).toEqual(['Second', 'First']);

    // Missing, repeated and foreign ids must not lose or move anything.
    const foreign = await createLesson((await createCourse()).id);
    for (const ids of [[lessons[0]!.id], [lessons[0]!.id, lessons[0]!.id], [lessons[0]!.id, foreign.id]]) {
      expect((await order(lessonPath, ids)).body.error.code).toBe('ORDER_OUTDATED');
    }
    expect((await admin.put(`/lessons/${lessons[0]!.id}`, lesson({ position: 9 }))).status).toBe(400);
  });

  it('deletes only courses nobody has joined, and frees their address', async () => {
    const admin = await signInAdmin();
    const joined = await createCourse();
    await prisma.enrollment.create({
      data: { userId: (await createUser()).id, courseId: joined.id, status: 'revoked' },
    });
    expect((await admin.delete(`/courses/${joined.id}`)).body.error.code).toBe('COURSE_HAS_LEARNERS');

    const { body } = await admin.post('/courses', { title: 'Mistake' });
    expect((await admin.delete(`/courses/${body.course.id}`)).status).toBe(204);
    expect((await admin.get(`/courses/${body.course.id}`)).status).toBe(404);
    expect((await admin.delete(`/courses/${body.course.id}`)).status).toBe(404);
    const again = await admin.post('/courses', { title: 'Mistake' });
    expect((await admin.get(`/courses/${again.body.course.id}`)).body.course.slug).toBe('mistake');

    const list = await admin.get('/courses?q=MIST&status=draft');
    expect(list.body).toMatchObject({ total: 1, courses: [{ title: 'Mistake', learnerCount: 0 }] });
  });

  it('adds each category once', async () => {
    const admin = await signInAdmin();
    const name = `Topic ${crypto.randomUUID()}`;
    expect((await admin.post('/categories', { name })).status).toBe(201);
    expect((await admin.post('/categories', { name: name.toUpperCase() })).status).toBe(409);
  });

  it('saves nothing when the audit log cannot be written', async () => {
    const admin = await signInAdmin();
    const course = await createCourse('draft');
    await prisma.$executeRaw`ALTER TABLE "AuditLog" ADD CONSTRAINT test_block CHECK (false) NOT VALID`;
    try {
      expect((await admin.put(`/courses/${course.id}`, details())).status).toBe(500);
    } finally {
      await prisma.$executeRaw`ALTER TABLE "AuditLog" DROP CONSTRAINT test_block`;
    }
    expect((await prisma.course.findUniqueOrThrow({ where: { id: course.id } })).title).toBe('Course');
  });
});

describe('Categories, moved lessons and planned prices', () => {
  const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  const plan = (over: Body = {}): Body => ({
    pricePaise: 19900,
    compareAtPaise: 49900,
    startsAt: at(60),
    endsAt: at(120),
    ...over,
  });
  const makeDue = (count: number) =>
    prisma.priceChange.findMany({ orderBy: { startsAt: 'asc' }, take: count }).then((rows) =>
      prisma.priceChange.updateMany({
        where: { id: { in: rows.map((r) => r.id) } },
        data: { startsAt: new Date(Date.now() - 1000) },
      }),
    );
  const priceOf = async (id: string) => {
    const c = await prisma.course.findUniqueOrThrow({ where: { id } });
    return [Number(c.pricePaise), c.compareAtPaise === null ? null : Number(c.compareAtPaise)];
  };

  it('renames categories, and deletes only unused ones', async () => {
    const admin = await signInAdmin();
    const { id } = (await admin.post('/categories', { name: `Web ${crypto.randomUUID()}` })).body
      .category;
    const course = await createCourse();
    await prisma.course.update({ where: { id: course.id }, data: { categoryId: id } });

    expect((await admin.put(`/categories/${id}`, { name: 'Web Development' })).status).toBe(204);
    const other = (await admin.post('/categories', { name: 'Design work' })).body.category;
    expect((await admin.put(`/categories/${other.id}`, { name: 'web development' })).status).toBe(409);
    expect((await admin.delete(`/categories/${id}`)).body.error.code).toBe('CATEGORY_IN_USE');
    await prisma.course.update({ where: { id: course.id }, data: { categoryId: null } });
    for (const unused of [id, other.id]) {
      expect((await admin.delete(`/categories/${unused}`)).status).toBe(204);
    }
  });

  it('moves a lesson to another module of the same course only, with its progress', async () => {
    const admin = await signInAdmin();
    const [user, course] = [await createUser(), await createCourse()];
    const lesson = await createLesson(course.id);
    const target = await createLesson(course.id);
    const foreign = await createLesson((await createCourse()).id);
    await prisma.lessonProgress.create({
      data: { userId: user.id, lessonId: lesson.id, status: 'completed' },
    });
    const move = (moduleId: string) =>
      admin.put(`/lessons/${lesson.id}`, {
        title: 'Moved',
        type: 'video',
        durationSec: 0,
        isFreePreview: false,
        isRequired: true,
        body: null,
        moduleId,
      });
    expect((await move(foreign.moduleId)).status).toBe(400);
    const { modules } = (await move(target.moduleId)).body;
    const moved = modules.find((m: { id: string }) => m.id === target.moduleId);
    expect(moved.lessons.map((l: { title: string }) => l.title)).toEqual(['Lesson', 'Moved']);
    expect(await prisma.lessonProgress.count({ where: { lessonId: lesson.id } })).toBe(1);
  });

  it('starts and ends a planned price by itself, and logs it', async () => {
    const admin = await signInAdmin();
    const { id } = await createCourse();
    const res = await admin.post('/price-changes', { courseId: id, ...plan() });
    expect(res.body.changes).toMatchObject([
      { pricePaise: 19900, compareAtPaise: 49900 },
      { pricePaise: Number(PRICE), compareAtPaise: null },
    ]);
    await applyPriceChanges();
    expect(await priceOf(id)).toEqual([Number(PRICE), null]);

    await makeDue(1);
    await Promise.all([applyPriceChanges(), applyPriceChanges()]);
    expect(await priceOf(id)).toEqual([19900, 49900]);
    await makeDue(1);
    await applyPriceChanges();
    expect(await priceOf(id)).toEqual([Number(PRICE), null]);
    const { logs } = (await admin.get('/audit-log?area=courses')).body;
    expect(logs.map((l: { action: string }) => l.action)).toEqual([
      'course.planned_price_started',
      'course.planned_price_started',
      'course.price_planned',
    ]);
  });

  it('ends on the last price when several are overdue', async () => {
    const admin = await signInAdmin();
    const { id } = await createCourse();
    await admin.post('/price-changes', { courseId: id, ...plan() });
    await prisma.$executeRaw`UPDATE "PriceChange" SET "startsAt" = "startsAt" - interval '1 day'`;
    await Promise.all([applyPriceChanges(), applyPriceChanges()]);
    await applyPriceChanges();
    expect(await priceOf(id)).toEqual([Number(PRICE), null]);
  });

  it('refuses impossible plans', async () => {
    const admin = await signInAdmin();
    const course = await createCourse();
    const bundle = await prisma.bundle.create({
      data: { slug: 'bundle', title: 'Bundle', pricePaise: PRICE },
    });
    const post = (body: Body) => admin.post('/price-changes', body);
    for (const body of [
      { ...plan() },
      { courseId: course.id, bundleId: bundle.id, ...plan() },
      { courseId: course.id, ...plan({ startsAt: at(-5) }) },
      { courseId: course.id, ...plan({ endsAt: at(30) }) },
      { courseId: course.id, ...plan({ compareAtPaise: 100 }) },
      { bundleId: bundle.id, ...plan() },
      { bundleId: bundle.id, ...plan({ pricePaise: 0, compareAtPaise: null }) },
    ]) {
      expect((await post(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await post({ courseId: crypto.randomUUID(), ...plan() })).status).toBe(404);
    const ok = await post({ bundleId: bundle.id, ...plan({ compareAtPaise: null, endsAt: null }) });
    expect((await admin.delete(`/price-changes/${ok.body.changes[0].id}`)).status).toBe(204);
    expect(await prisma.priceChange.count()).toBe(0);
  });

  it('does not let an old page put an earlier price back', async () => {
    const admin = await signInAdmin();
    const bundle = await prisma.bundle.create({
      data: { slug: 'bundle', title: 'Bundle', pricePaise: 20000n },
    });
    const details = { title: 'Bundle', slug: 'bundle', description: null, courseIds: [] };
    const save = (expectedPricePaise: number) =>
      admin.put(`/bundles/${bundle.id}`, { ...details, pricePaise: 10000, expectedPricePaise });
    expect((await save(10000)).body.error.code).toBe('PRICE_CHANGED');
    expect((await save(20000)).status).toBe(200);
  });
});

describe('Admin bundles', () => {
  const save = (courseIds: string[], over: Body = {}): Body => ({
    title: 'Track',
    slug: 'track',
    description: '',
    pricePaise: 80000,
    courseIds,
    ...over,
  });

  it('creates, fills and publishes a bundle, with a log entry for each change', async () => {
    const admin = await signInAdmin();
    const [first, second] = [await createCourse(), await createCourse()];
    const { id } = (await admin.post('/bundles', { title: 'Career Track' })).body.bundle;
    expect((await admin.get(`/bundles/${id}`)).body.bundle).toMatchObject({
      slug: 'career-track',
      status: 'draft',
      courses: [],
    });
    const publish = () => admin.put(`/bundles/${id}/status`, { status: 'published' });

    expect((await publish()).body.error.code).toBe('BUNDLE_NEEDS_COURSES');
    await admin.put(`/bundles/${id}`, save([first.id, second.id], { pricePaise: 0 }));
    expect((await publish()).body.error.code).toBe('BUNDLE_NEEDS_PRICE');
    await admin.put(`/bundles/${id}`, save([first.id, second.id]));
    expect((await publish()).body.bundle.status).toBe('published');
    expect((await request(app).get('/api/v1/bundles/track')).body.bundle.courses).toHaveLength(2);

    // A bundle on sale must stay sellable, and a refused change must leave it as it was.
    const emptied = await admin.put(`/bundles/${id}`, save([first.id]));
    expect(emptied.body.error.code).toBe('BUNDLE_NEEDS_COURSES');
    expect(await prisma.bundleCourse.count()).toBe(2);

    expect(await actions()).toEqual([
      'bundle.created',
      'bundle.updated',
      'bundle.updated',
      'bundle.published',
    ]);
    const list = (await admin.get('/bundles')).body;
    expect(list.bundles[0]).toMatchObject({ courseCount: 2, unpublishedCount: 0, soldCount: 0 });
  });

  it('rejects bad details', async () => {
    const admin = await signInAdmin();
    const course = await createCourse();
    const { id } = (await admin.post('/bundles', { title: 'Bundle' })).body.bundle;
    for (const bad of [
      { pricePaise: -1 },
      { slug: 'Not A Slug' },
      { status: 'published' },
      { courseIds: [course.id, course.id] },
      { courseIds: [crypto.randomUUID()] },
    ]) {
      const res = await admin.put(`/bundles/${id}`, save([course.id], bad));
      expect(res.status, JSON.stringify(bad)).toBe(400);
    }
    expect((await admin.get(`/bundles/${crypto.randomUUID()}`)).status).toBe(404);
  });

  it('deletes a bundle only while nobody has ordered it', async () => {
    const admin = await signInAdmin();
    const [ordered, unused] = await Promise.all(
      ['a', 'b'].map((slug) =>
        prisma.bundle.create({ data: { slug, title: slug, pricePaise: PRICE } }),
      ),
    );
    await createOrder((await createUser()).id, ordered!.id, 'bundle');
    expect((await admin.delete(`/bundles/${ordered!.id}`)).body.error.code).toBe('BUNDLE_HAS_ORDERS');
    expect((await admin.delete(`/bundles/${unused!.id}`)).status).toBe(204);
    expect(await prisma.bundle.count()).toBe(1);
  });
});

describe('Admin students and enrollments', () => {
  const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
  const canLearn = async (user: { id: string; role: UserRole }, courseSlug: string) =>
    (await request(app).get(`/api/v1/courses/${courseSlug}/learn`).set('Cookie', cookiesFor(user))).status;

  it('refuses everyone but administrators', async () => {
    const learner = await createUser();
    const course = await createCourse();
    const enrollment = await prisma.enrollment.create({
      data: { userId: learner.id, courseId: course.id, status: 'revoked' },
    });
    const calls: ['get' | 'post' | 'put' | 'delete', string][] = [
      ['get', '/dashboard'],
      ['get', '/bundles'],
      ['post', '/bundles'],
      ['get', '/students'],
      ['get', `/students/${learner.id}`],
      ['put', `/students/${learner.id}/status`],
      ['post', `/students/${learner.id}/password-reset`],
      ['get', '/enrollments'],
      ['post', '/enrollments'],
      ['put', `/enrollments/${enrollment.id}`],
      ['get', '/payments'],
      ['get', '/payments/events'],
      ['put', `/payments/events/${course.id}/handled`],
      ['get', `/enrollments/${enrollment.id}`],
      ['get', `/price-changes?courseId=${course.id}`],
      ['post', '/price-changes'],
      ['delete', `/price-changes/${course.id}`],
      ['put', `/categories/${course.id}`],
      ['delete', `/categories/${course.id}`],
      ['get', '/audit-log'],
      ['get', '/coupons'],
      ['post', '/coupons'],
      ['put', `/coupons/${course.id}`],
      ['delete', `/coupons/${course.id}`],
      ['get', '/reports/timeline'],
      ['get', '/reports/sales'],
      ['get', '/reports/courses'],
      ['get', '/announcements'],
      ['get', '/announcements/audience?audience=all'],
      ['post', '/announcements'],
      ['put', `/announcements/${course.id}`],
      ['delete', `/announcements/${course.id}`],
      ['get', `/lessons/${course.id}/quiz`],
      ['put', `/lessons/${course.id}/quiz`],
      ['get', `/lessons/${course.id}/assignment`],
      ['put', `/lessons/${course.id}/assignment`],
      ['get', '/submissions'],
      ['get', `/submissions/${course.id}`],
      ['put', `/submissions/${course.id}/grade`],
      ['get', '/live-sessions'],
      ['post', '/live-sessions'],
      ['put', `/live-sessions/${course.id}`],
      ['put', `/live-sessions/${course.id}/cancel`],
      ['get', '/messages'],
      ['put', `/messages/${course.id}`],
      ['delete', `/messages/${course.id}`],
      ['get', '/settings'],
      ['put', '/settings'],
    ];
    for (const [method, path] of calls) {
      expect((await request(app)[method](`/api/v1/admin${path}`)).status, path).toBe(401);
      expect((await as(learner)[method](path, {})).status, path).toBe(403);
    }
    const admin = await createUser({ role: 'admin' });
    for (const [method, path] of calls.filter(([m]) => m !== 'get')) {
      const noCsrf = await request(app)[method](`/api/v1/admin${path}`).set('Cookie', cookiesFor(admin));
      expect(noCsrf.body.error.code, path).toBe('CSRF_INVALID');
    }
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it('suspends a learner everywhere at once, and needs a reason', async () => {
    const admin = await signInAdmin();
    const learner = await createUser();
    await prisma.refreshToken.create({
      data: {
        userId: learner.id,
        familyId: crypto.randomUUID(),
        tokenHash: 'hash',
        expiresAt: new Date(inDays(1)),
      },
    });
    const setStatus = (status: string, reason?: string) =>
      admin.put(`/students/${learner.id}/status`, { status, reason });
    const me = async () =>
      (await request(app).get('/api/v1/auth/me').set('Cookie', cookiesFor(learner))).status;

    expect((await setStatus('suspended')).status).toBe(400);
    expect(await me()).toBe(200);
    expect((await setStatus('suspended', 'Shared account')).body.student.status).toBe('suspended');
    expect(await me()).toBe(403);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
    expect((await admin.post(`/students/${learner.id}/password-reset`)).status).toBe(409);

    expect((await setStatus('active', 'Resolved')).body.student.status).toBe('active');
    expect(await me()).toBe(200);
    const { history } = (await admin.get(`/students/${learner.id}`)).body;
    expect(history.map((h: { action: string }) => h.action)).toEqual([
      'user.activated',
      'user.suspended',
    ]);
    expect(history[1].metadata.reason).toBe('Shared account');
  });

  it('does not confirm an email address by lifting a suspension', async () => {
    const admin = await signInAdmin();
    const learner = await createUser({ emailVerifiedAt: null });
    await admin.put(`/students/${learner.id}/status`, { status: 'suspended', reason: 'Spam' });
    const res = await admin.put(`/students/${learner.id}/status`, {
      status: 'active',
      reason: 'Mistake',
    });
    expect(res.body.student.status).toBe('pending');
  });

  it('cannot suspend, open or list administrators', async () => {
    const other = await createUser({ role: 'admin' });
    const admin = await signInAdmin();
    const change = { status: 'suspended', reason: 'Because' };
    expect((await admin.put(`/students/${other.id}/status`, change)).status).toBe(404);
    expect((await admin.get(`/students/${other.id}`)).status).toBe(404);
    expect((await admin.get('/students')).body.total).toBe(0);
  });

  it('never sends password data, and finds learners by name, email or phone', async () => {
    const admin = await signInAdmin();
    const learner = await createUser({ passwordHash: 'secret-hash' });
    await prisma.user.update({
      where: { id: learner.id },
      data: { fullName: 'Asha Rao', phone: '+919800000001' },
    });
    await createUser();
    for (const q of ['asha', learner.email.slice(0, 12), '9800000001']) {
      const res = await admin.get(`/students?q=${encodeURIComponent(q)}`);
      expect(res.body.students.map((s: { id: string }) => s.id), q).toEqual([learner.id]);
    }
    const detail = await admin.get(`/students/${learner.id}`);
    expect(detail.text).not.toContain('secret-hash');
    expect(detail.text).not.toMatch(/passwordHash|tokenHash/);
  });

  it('grants, revokes, restores and ends access, and logs each reason', async () => {
    const admin = await signInAdmin();
    const learner = await createUser();
    const course = await createCourse();
    await createLesson(course.id);
    const grant = (over: Body = {}) =>
      admin.post('/enrollments', {
        userId: learner.id,
        courseId: course.id,
        expiresAt: null,
        reason: 'Scholarship',
        ...over,
      });

    expect((await grant({ reason: '' })).status).toBe(400);
    expect((await grant({ expiresAt: inDays(-1) })).status).toBe(400);
    expect((await grant({ courseId: (await createCourse('draft')).id })).status).toBe(404);
    expect(await canLearn(learner, course.slug)).toBe(403);

    const granted = await grant();
    expect(granted.body.enrollment).toMatchObject({ source: 'admin_grant', status: 'active' });
    expect(await canLearn(learner, course.slug)).toBe(200);
    expect((await grant()).body.error.code).toBe('ALREADY_ENROLLED');

    const path = `/enrollments/${granted.body.enrollment.id}`;
    expect((await admin.put(path, { status: 'revoked' })).status).toBe(400);
    await admin.put(path, { status: 'revoked', reason: 'Refunded' });
    expect(await canLearn(learner, course.slug)).toBe(403);

    await admin.put(path, { status: 'active', expiresAt: null, reason: 'Paid again' });
    expect(await canLearn(learner, course.slug)).toBe(200);
    const until = inDays(5);
    const ended = await admin.put(path, { status: 'active', expiresAt: until, reason: 'Trial' });
    expect(ended.body.enrollment.expiresAt).toBe(until);

    const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } });
    expect(logs.map((l) => [l.action, (l.metadata as Body).reason])).toEqual([
      ['enrollment.granted', 'Scholarship'],
      ['enrollment.revoked', 'Refunded'],
      ['enrollment.restored', 'Paid again'],
      ['enrollment.end_changed', 'Trial'],
    ]);
    const { history } = (await admin.get(`/students/${learner.id}`)).body;
    expect(history[0].courseTitle).toBe(course.title);
    const shown = (await admin.get('/audit-log?area=enrollments')).body.logs[0];
    expect(shown.target).toBe(`${learner.fullName}, ${course.title}`);
  });

  it('shows access that has run out as expired, and keeps finished courses finished', async () => {
    const admin = await signInAdmin();
    const learner = await createUser();
    const course = await createCourse();
    const enrollment = await prisma.enrollment.create({
      data: {
        userId: learner.id,
        courseId: course.id,
        status: 'completed',
        completedAt: new Date(),
        expiresAt: new Date(inDays(-1)),
      },
    });
    const total = async (status: string) =>
      (await admin.get(`/enrollments?status=${status}`)).body.total;
    expect(await total('expired')).toBe(1);
    expect(await total('completed')).toBe(0);
    expect((await admin.get('/enrollments')).body.enrollments[0].status).toBe('expired');

    await admin.put(`/enrollments/${enrollment.id}`, {
      status: 'active',
      expiresAt: null,
      reason: 'Extended',
    });
    expect(await total('completed')).toBe(1);
  });

  it('shows progress lesson by lesson', async () => {
    const admin = await signInAdmin();
    const [user, course] = [await createUser(), await createCourse()];
    const lesson = await createLesson(course.id);
    await createLesson(course.id);
    const { id } = await prisma.enrollment.create({
      data: { userId: user.id, courseId: course.id },
    });
    await prisma.lessonProgress.create({
      data: { userId: user.id, lessonId: lesson.id, status: 'completed', completedAt: new Date() },
    });
    const { enrollment, modules, lastActiveAt } = (await admin.get(`/enrollments/${id}`)).body;
    expect(enrollment).toMatchObject({ progressPct: 50, learner: { id: user.id } });
    expect(lastActiveAt).not.toBeNull();
    const lessons = modules.flatMap((m: { lessons: object[] }) => m.lessons);
    expect(lessons).toMatchObject([
      { completed: true, started: true },
      { completed: false, started: false, completedAt: null },
    ]);
    expect((await admin.get(`/enrollments/${crypto.randomUUID()}`)).status).toBe(404);
  });

  it('counts progress over required lessons only', async () => {
    const admin = await signInAdmin();
    const [learner, other] = [await createUser(), await createUser()];
    const course = await createCourse();
    const lessons = [await createLesson(course.id), await createLesson(course.id), await createLesson(course.id)];
    await prisma.lesson.update({ where: { id: lessons[2]!.id }, data: { isRequired: false } });
    for (const user of [learner, other]) {
      await prisma.enrollment.create({ data: { userId: user.id, courseId: course.id } });
    }
    for (const lesson of [lessons[0]!, lessons[2]!]) {
      await prisma.lessonProgress.create({
        data: { userId: learner.id, lessonId: lesson.id, status: 'completed' },
      });
    }
    const progress = async (id: string) =>
      (await admin.get(`/students/${id}`)).body.enrollments[0].progressPct;
    expect(await progress(learner.id)).toBe(50);
    expect(await progress(other.id)).toBe(0);
  });
});

describe('Admin dashboard, payments and audit log', () => {
  it('adds up paid orders only, and lists what needs attention', async () => {
    const admin = await signInAdmin();
    const { user, course, rzp } = await orderFixture();
    await createOrder(user.id, course.id);
    await sendWebhook(rzp, { paymentId: 'pay_ok' });
    await sendWebhook('order_unknown', { paymentId: 'pay_lost' });

    const dashboard = (await admin.get('/dashboard?days=7')).body;
    expect(dashboard).toMatchObject({
      totals: { learners: 1, courses: 1, bundles: 0, revenuePaise: Number(PRICE) },
      period: { newLearners: 1, revenuePaise: Number(PRICE) },
      enrollmentsPerCourse: [{ title: 'Course', count: 1 }],
      paymentsToReview: 1,
    });
    expect(dashboard.enrollmentsPerDay).toHaveLength(7);
    expect(dashboard.enrollmentsPerDay[6].count).toBe(1);
    expect(dashboard.recentOrders).toHaveLength(1);
    expect((await admin.get('/dashboard?days=5')).status).toBe(400);

    expect((await admin.get('/payments')).body.total).toBe(2);
    const { number } = await prisma.order.findUniqueOrThrow({ where: { razorpayOrderId: rzp } });
    const byNumber = await admin.get(`/payments?q=jl-${String(number).padStart(6, '0')}`);
    expect(byNumber.body.orders).toMatchObject([{ number }]);
    const [paid] = (await admin.get('/payments?q=pay_ok')).body.orders;
    expect(paid).toMatchObject({
      status: 'paid',
      items: ['Course'],
      learner: { id: user.id },
      payments: [{ razorpayPaymentId: 'pay_ok', method: 'upi', amountPaise: Number(PRICE) }],
    });
  });

  it('shows payment messages without their full contents', async () => {
    const admin = await signInAdmin();
    await sendWebhook('order_unknown', { paymentId: 'pay_lost' });
    const res = await admin.get('/payments/events?status=failed');
    expect(res.body.events[0]).toMatchObject({
      error: 'Order not found',
      razorpayOrderId: 'order_unknown',
      razorpayPaymentId: 'pay_lost',
    });
    expect(res.body.events[0]).not.toHaveProperty('payload');

    const { id } = res.body.events[0];
    const review = (reason: string) => admin.put(`/payments/events/${id}/handled`, { reason });
    expect((await review('')).status).toBe(400);
    expect((await review('Refunded in Razorpay')).status).toBe(204);
    expect((await review('Again')).status).toBe(404);
    expect((await admin.get('/payments/events?status=failed')).body.total).toBe(0);
    expect((await admin.get('/payments/events?status=handled')).body.total).toBe(1);
    expect((await admin.get('/dashboard')).body.paymentsToReview).toBe(0);
  });

  it('names what each audit entry was about, and offers no way to change one', async () => {
    const admin = await signInAdmin();
    const course = await createCourse('draft');
    await admin.post(`/courses/${course.id}/modules`, { title: 'Basics' });
    const { id } = (await admin.post('/bundles', { title: 'Short lived' })).body.bundle;
    await admin.delete(`/bundles/${id}`);

    const { logs, total } = (await admin.get('/audit-log')).body;
    expect(total).toBe(3);
    expect(logs.map((l: { target: string }) => l.target)).toEqual([
      'Short lived',
      'Short lived',
      'Basics, Course',
    ]);
    expect((await admin.get('/audit-log?area=bundles')).body.total).toBe(2);
    expect((await admin.delete(`/audit-log/${logs[0].id}`)).status).toBe(404);
    expect((await admin.put(`/audit-log/${logs[0].id}`, {})).status).toBe(404);
  });
});

describe('Coupons', () => {
  const buy = (user: { id: string; role: UserRole }, itemId: string, couponCode?: string) =>
    request(app)
      .post('/api/v1/orders')
      .set('Cookie', cookiesFor(user))
      .set('X-CSRF-Token', CSRF)
      .set('Idempotency-Key', crypto.randomUUID())
      .send({ itemType: 'course', itemId, couponCode });
  const quote = (user: { id: string; role: UserRole }, itemId: string, code: string) =>
    request(app)
      .post('/api/v1/coupons/validate')
      .set('Cookie', cookiesFor(user))
      .set('X-CSRF-Token', CSRF)
      .send({ itemType: 'course', itemId, code });
  const createCoupon = (over: Partial<Prisma.CouponUncheckedCreateInput> = {}) =>
    prisma.coupon.create({ data: { code: 'SAVE10', type: 'percent', value: 10, ...over } });
  const payFor = async (orderId: string, amount: number) => {
    const { razorpayOrderId } = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    return sendWebhook(razorpayOrderId!, { amount, paymentId: `pay_${orderId}` });
  };
  const input = (over: Body = {}): Body => ({
    code: 'save10',
    type: 'percent',
    value: 10,
    maxRedemptions: null,
    perUserLimit: 1,
    validFrom: null,
    validTo: null,
    minAmountPaise: null,
    itemIds: [],
    active: true,
    ...over,
  });

  it('takes the discount off in whole paise, the same in the quote and the order', async () => {
    const user = await createUser();
    const course = await createCourse();
    await createCoupon({ value: 33 });
    const quoted = await quote(user, course.id, 'save10');
    expect(quoted.body.quote).toEqual({
      code: 'SAVE10',
      subtotalPaise: 49900,
      discountPaise: 16467,
      totalPaise: 33433,
    });
    expect((await buy(user, course.id, 'save10')).body.order.totalPaise).toBe(33433);
    await prisma.coupon.updateMany({ data: { type: 'flat', value: 10050 } });
    expect((await quote(user, course.id, 'SAVE10')).body.quote.totalPaise).toBe(39850);
  });

  it('checks who asks, and accepts no price from them', async () => {
    const course = await createCourse();
    const body = { itemType: 'course', itemId: course.id, code: 'SAVE10' };
    expect((await request(app).post('/api/v1/coupons/validate').send(body)).status).toBe(401);
    const user = await createUser();
    const send = (headers: Record<string, string>, extra = {}) =>
      request(app)
        .post('/api/v1/coupons/validate')
        .set({ Cookie: cookiesFor(user), ...headers })
        .send({ ...body, ...extra });
    expect((await send({})).status).toBe(403);
    expect((await send({ 'X-CSRF-Token': CSRF }, { subtotalPaise: 1 })).status).toBe(400);
  });

  it('refuses coupons that are off, out of date, for other items or too small orders', async () => {
    const user = await createUser();
    const [course, other] = [await createCourse(), await createCourse()];
    const coupon = await createCoupon();
    const allowed = {
      active: true,
      validFrom: null,
      validTo: null,
      itemIds: [],
      minAmountPaise: null,
      type: 'percent',
      value: 10,
    };
    for (const bad of [
      { active: false },
      { validFrom: new Date(Date.now() + 60_000) },
      { validTo: new Date(Date.now() - 60_000) },
      { itemIds: [other.id] },
      { minAmountPaise: PRICE + 1n },
      { type: 'flat', value: Number(PRICE) - 99 },
      { type: 'percent', value: 100 },
    ]) {
      await prisma.coupon.update({ where: { id: coupon.id }, data: { ...allowed, ...bad } });
      const name = Object.keys(bad).join();
      expect((await quote(user, course.id, 'SAVE10')).body.error?.code, name).toBe('INVALID_COUPON');
      expect((await buy(user, course.id, 'SAVE10')).body.error?.code, name).toBe('INVALID_COUPON');
    }
    expect(await prisma.order.count()).toBe(0);
    await prisma.coupon.update({
      where: { id: coupon.id },
      data: { ...allowed, itemIds: [course.id], minAmountPaise: PRICE },
    });
    expect((await quote(user, course.id, 'SAVE10')).status).toBe(200);
  });

  it('gives the last use to only one of two buyers at the same moment', async () => {
    const course = await createCourse();
    await createCoupon({ maxRedemptions: 1 });
    const users = await Promise.all([1, 2, 3, 4].map(() => createUser()));
    const results = await Promise.all(users.map((u) => buy(u, course.id, 'SAVE10')));
    expect(results.map((r) => r.status).sort()).toEqual([201, 400, 400, 400]);
    expect(await prisma.order.count()).toBe(1);
  });

  it('counts each learner once, but lets them retry the same purchase', async () => {
    const user = await createUser();
    const [course, other] = [await createCourse(), await createCourse()];
    await createCoupon();
    const first = await buy(user, course.id, 'SAVE10');
    const retry = await buy(user, course.id, 'SAVE10');
    expect([first.status, retry.status]).toEqual([201, 201]);
    // A second course at the same time would use the discount twice.
    expect((await buy(user, other.id, 'SAVE10')).body.error.code).toBe('INVALID_COUPON');

    await payFor(retry.body.order.id, retry.body.order.totalPaise);
    await prisma.order.updateMany({ data: { createdAt: new Date(0) } });
    expect((await buy(user, other.id, 'SAVE10')).body.error.code).toBe('INVALID_COUPON');
    expect((await buy(await createUser(), other.id, 'SAVE10')).status).toBe(201);
  });

  it('frees a use when an order is abandoned, and still honours a late payment', async () => {
    const [slow, quick] = [await createUser(), await createUser()];
    const course = await createCourse();
    await createCoupon({ maxRedemptions: 1 });
    const { order } = (await buy(slow, course.id, 'SAVE10')).body;
    expect((await buy(quick, course.id, 'SAVE10')).status).toBe(400);
    await prisma.order.updateMany({ data: { createdAt: new Date(Date.now() - 31 * 60_000) } });
    expect((await buy(quick, course.id, 'SAVE10')).status).toBe(201);
    expect((await payFor(order.id, order.totalPaise)).body.outcome).toBe('processed');
    expect(await prisma.enrollment.count({ where: { userId: slow.id } })).toBe(1);
  });

  it('answers a double click with one order', async () => {
    const user = await createUser();
    const course = await createCourse();
    const key = crypto.randomUUID();
    const click = () =>
      request(app)
        .post('/api/v1/orders')
        .set('Cookie', cookiesFor(user))
        .set('X-CSRF-Token', CSRF)
        .set('Idempotency-Key', key)
        .send({ itemType: 'course', itemId: course.id });
    const results = await Promise.all([click(), click(), click()]);
    expect(new Set(results.map((r) => r.body.order?.id)).size).toBe(1);
    expect(await prisma.order.count()).toBe(1);
  });

  it('slows down guessing codes, per learner', async () => {
    const [guesser, other] = [await createUser(), await createUser()];
    const course = await createCourse();
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await quote(guesser, course.id, `GUESS${i}`)).status;
    expect(last).toBe(429);
    expect((await quote(other, course.id, 'GUESS')).status).toBe(400);
  });

  it('lets administrators manage coupons, and logs it', async () => {
    const admin = await signInAdmin();
    const course = await createCourse();
    const created = await admin.post('/coupons', input({ itemIds: [course.id] }));
    expect(created.body.coupon).toMatchObject({
      code: 'SAVE10',
      usedCount: 0,
      items: [{ id: course.id, title: 'Course' }],
    });
    expect((await admin.post('/coupons', input())).body.error.code).toBe('COUPON_EXISTS');
    for (const bad of [
      { code: 'AB' },
      { code: 'HAS SPACE' },
      { value: 100 },
      { value: 0 },
      { value: 1.5 },
      { type: 'flat', value: 99 },
      { perUserLimit: 0 },
      { itemIds: [crypto.randomUUID()] },
      { validFrom: '2027-02-01T00:00:00Z', validTo: '2027-01-01T00:00:00Z' },
      { usedCount: 0 },
    ]) {
      const res = await admin.post('/coupons', input({ code: 'OTHER', ...bad }));
      expect(res.status, JSON.stringify(bad)).toBe(400);
    }

    const { code: _code, ...rest } = input({ value: 20, validTo: '2030-01-01T18:29:59Z' });
    const path = `/coupons/${created.body.coupon.id}`;
    expect((await admin.put(path, rest)).body.coupon).toMatchObject({ value: 20, items: [] });
    await admin.put(path, rest);
    expect((await admin.put(path, input())).status).toBe(400);

    const { order } = (await buy(await createUser(), course.id, 'SAVE10')).body;
    expect((await admin.delete(path)).body.error.code).toBe('COUPON_HAS_ORDERS');
    expect((await admin.get('/coupons')).body.coupons[0].usedCount).toBe(0);
    await payFor(order.id, order.totalPaise);
    expect((await admin.get('/coupons?q=save')).body.coupons[0].usedCount).toBe(1);

    const unused = await admin.post('/coupons', input({ code: 'UNUSED' }));
    expect((await admin.delete(`/coupons/${unused.body.coupon.id}`)).status).toBe(204);
    expect(await actions()).toEqual([
      'coupon.created',
      'coupon.updated',
      'coupon.created',
      'coupon.deleted',
    ]);
    const { logs } = (await admin.get('/audit-log?area=coupons')).body;
    expect(logs[2]).toMatchObject({
      target: 'SAVE10',
      metadata: { changed: ['value', 'validTo', 'itemIds'] },
    });
  });
});

describe('Admin reports', () => {
  /** A paid order whose payment arrived at the given moment. */
  async function sale(itemType: string, itemId: string, at: string, over = {}) {
    const user = await createUser();
    await prisma.user.update({ where: { id: user.id }, data: { createdAt: new Date(at) } });
    const order = await createOrder(user.id, itemId, itemType);
    await prisma.order.update({ where: { id: order.id }, data: { status: 'paid', ...over } });
    await prisma.payment.create({
      data: {
        orderId: order.id,
        razorpayPaymentId: crypto.randomUUID(),
        status: 'captured',
        amountPaise: PRICE,
        capturedAt: new Date(at),
      },
    });
    return user;
  }

  it('groups revenue by days in India, and leaves out unpaid and refunded orders', async () => {
    const admin = await signInAdmin();
    const course = await createCourse();
    // 23:30 on 31 January and 00:30 on 1 February in India.
    await sale('course', course.id, '2026-01-31T18:00:00Z');
    await sale('course', course.id, '2026-01-31T19:00:00Z', { discountPaise: 500n });
    await sale('course', course.id, '2026-02-01T12:00:00Z', { status: 'refunded' });
    await createOrder((await createUser()).id, course.id);

    const timeline = async (query: string) =>
      (await admin.get(`/reports/timeline?${query}`)).body.rows as Body[];
    const range = 'from=2026-01-30&to=2026-02-02';
    expect((await timeline(range)).map((r) => [r.period, r.orders, r.newLearners])).toEqual([
      ['2026-01-30', 0, 0],
      ['2026-01-31', 1, 1],
      ['2026-02-01', 1, 2],
      ['2026-02-02', 0, 0],
    ]);
    expect(await timeline(`${range}&group=month`)).toEqual([
      expect.objectContaining({ period: '2026-01-01', revenuePaise: 49900, discountPaise: 0 }),
      expect.objectContaining({ period: '2026-02-01', revenuePaise: 49900, discountPaise: 500 }),
    ]);
    // 31 January 2026 is a Saturday and 1 February a Sunday, so both fall in the same week.
    expect((await timeline(`${range}&group=week`)).map((r) => [r.period, r.orders])).toEqual([
      ['2026-01-26', 2],
      ['2026-02-02', 0],
    ]);
    // Only the last hour and a half of 31 January.
    expect((await admin.get('/reports/sales?from=2026-01-31&to=2026-01-31')).body.rows).toEqual([
      { type: 'course', id: course.id, title: 'Course', orders: 1, revenuePaise: 49900, discountPaise: 0 },
    ]);
  });

  it('separates bundles from courses, and counts how people joined', async () => {
    const admin = await signInAdmin();
    const [course, quiet] = [await createCourse(), await createCourse()];
    await prisma.course.update({ where: { id: quiet.id }, data: { title: 'Quiet' } });
    const bundle = await prisma.bundle.create({
      data: { slug: 'b', title: 'Bundle', pricePaise: PRICE },
    });
    const at = '2026-03-10T06:00:00Z';
    const buyers = [
      await sale('bundle', bundle.id, at),
      await sale('bundle', bundle.id, at),
      await sale('course', course.id, at),
    ];
    for (const [i, user] of buyers.entries()) {
      await prisma.enrollment.create({
        data: {
          userId: user.id,
          courseId: course.id,
          source: i < 2 ? 'bundle' : 'purchase',
          enrolledAt: new Date(at),
          completedAt: i === 0 ? new Date() : null,
        },
      });
    }
    const range = 'from=2026-03-01&to=2026-03-31';
    const sales = (await admin.get(`/reports/sales?${range}`)).body.rows;
    expect(sales.map((r: Body) => [r.title, r.orders])).toEqual([
      ['Bundle', 2],
      ['Course', 1],
    ]);
    const courses = (await admin.get(`/reports/courses?${range}`)).body.rows;
    expect(courses[0]).toMatchObject({ bundle: 2, purchase: 1, joined: 3, completed: 1 });
    expect(courses[1]).toMatchObject({ title: 'Quiet', joined: 0, completed: 0 });
  });

  it('rejects impossible ranges', async () => {
    const admin = await signInAdmin();
    for (const query of [
      '',
      'from=2026-01-02&to=2026-01-01',
      'from=2020-01-01&to=2026-01-01',
      'from=2026-02-30&to=2026-03-01',
      "from=2026-01-01'--&to=2026-01-02",
      'from=2026-01-01&to=2026-01-02&group=hour',
    ]) {
      expect((await admin.get(`/reports/timeline?${query}`)).status, query).toBe(400);
    }
  });

  it('defuses formulas in exported files', () => {
    const csv = toCsv([['=HYPERLINK("x")', ' +1', '-2', '@a', 'Say "hi", ok', 5, 'हिन्दी']]);
    expect(csv).toBe(
      `\uFEFF"'=HYPERLINK(""x"")","' +1","'-2","'@a","Say ""hi"", ok",5,"हिन्दी"\r\n`,
    );
  });
});

describe('Announcements', () => {
  const input = (over: Body = {}): Body => ({
    title: 'Live class on Saturday',
    body: 'Join us at 6 PM.',
    audience: 'all',
    audienceId: null,
    sendEmail: false,
    publishAt: null,
    ...over,
  });
  const inbox = (user: { id: string; role: UserRole }, method: 'get' | 'put', path = '') =>
    request(app)
      [method](`/api/v1/me/notifications${path}`)
      .set('Cookie', cookiesFor(user))
      .set('X-CSRF-Token', CSRF);
  const titles = async (user: { id: string; role: UserRole }) =>
    (await inbox(user, 'get')).body.notifications.map((n: { title: string }) => n.title);
  const inOneHour = () => new Date(Date.now() + 3_600_000).toISOString();
  const makeDue = () => prisma.announcement.updateMany({ data: { publishAt: new Date(0) } });

  it('reaches every learner once, and nobody else', async () => {
    const admin = await signInAdmin();
    const [learner, suspended] = [await createUser(), await createUser()];
    await prisma.user.update({ where: { id: suspended.id }, data: { status: 'suspended' } });

    const res = await admin.post('/announcements', input());
    expect(res.status).toBe(201);
    expect(res.body.announcement).toMatchObject({ people: 1, read: 0, emailed: 0 });
    expect(await prisma.notification.findMany({ select: { userId: true } })).toEqual([
      { userId: learner.id },
    ]);
    await publishDue();
    expect(await prisma.notification.count()).toBe(1);
    expect((await admin.get('/audit-log?area=announcements')).body.logs).toMatchObject([
      { action: 'announcement.sent', target: 'Live class on Saturday' },
    ]);
  });

  it('reaches only learners with access to a course, or buyers of a bundle', async () => {
    const admin = await signInAdmin();
    const course = await createCourse();
    const [current, ended, removed, buyer, unpaid] = await Promise.all(
      Array.from({ length: 5 }, () => createUser()),
    );
    const enroll = (user: { id: string }, over = {}) =>
      prisma.enrollment.create({ data: { userId: user.id, courseId: course.id, ...over } });
    await enroll(current!);
    await enroll(ended!, { expiresAt: new Date(0) });
    await enroll(removed!, { status: 'revoked' });
    const bundle = await prisma.bundle.create({
      data: { slug: 'bundle', title: 'Bundle', pricePaise: PRICE },
    });
    const { id } = await createOrder(buyer!.id, bundle.id, 'bundle');
    await prisma.order.update({ where: { id }, data: { status: 'paid' } });
    await createOrder(unpaid!.id, bundle.id, 'bundle');

    const count = async (audience: string, audienceId: string) =>
      (await admin.get(`/announcements/audience?audience=${audience}&audienceId=${audienceId}`)).body;
    expect(await count('course', course.id)).toMatchObject({ people: 1, emails: 1 });
    expect(await count('bundle', bundle.id)).toMatchObject({ people: 1 });

    const toCourse = input({ title: 'Course news', audience: 'course', audienceId: course.id });
    const toBundle = input({ title: 'Bundle news', audience: 'bundle', audienceId: bundle.id });
    expect((await admin.post('/announcements', toCourse)).body.announcement.audienceTitle).toBe('Course');
    await admin.post('/announcements', toBundle);
    expect(await titles(current!)).toEqual(['Course news']);
    expect(await titles(buyer!)).toEqual(['Bundle news']);
    for (const user of [ended!, removed!, unpaid!]) expect(await titles(user)).toEqual([]);
  });

  it('sends a scheduled one once when its time comes, and allows changes only before', async () => {
    const admin = await signInAdmin();
    const learner = await createUser();
    const { id } = (await admin.post('/announcements', input({ publishAt: inOneHour() }))).body
      .announcement;
    await publishDue();
    expect(await titles(learner)).toEqual([]);

    const change = input({ title: 'Live class on Sunday', publishAt: inOneHour() });
    expect((await admin.put(`/announcements/${id}`, change)).status).toBe(200);
    await makeDue();
    await Promise.all([publishDue(), publishDue()]);
    await publishDue();
    expect(await titles(learner)).toEqual(['Live class on Sunday']);
    expect((await admin.put(`/announcements/${id}`, change)).body.error.code).toBe('ALREADY_SENT');
    expect((await admin.get('/announcements?status=scheduled')).body.total).toBe(0);
  });

  it('disappears for learners when it is deleted', async () => {
    const admin = await signInAdmin();
    const learner = await createUser();
    const { id } = (await admin.post('/announcements', input())).body.announcement;
    expect((await admin.delete(`/announcements/${id}`)).status).toBe(204);
    expect(await titles(learner)).toEqual([]);
    expect((await admin.delete(`/announcements/${id}`)).status).toBe(404);
  });

  it('refuses incomplete announcements', async () => {
    const admin = await signInAdmin();
    const course = await createCourse();
    for (const over of [
      { title: '' },
      { title: 'Two\nlines' },
      { body: ' ' },
      { body: 'x'.repeat(2001) },
      { audience: 'course' },
      { audienceId: course.id },
      { audience: 'everyone' },
      { publishAt: new Date(Date.now() - 60_000).toISOString() },
      { sentAt: new Date().toISOString() },
    ]) {
      const res = await admin.post('/announcements', input(over));
      expect(res.status, JSON.stringify(over).slice(0, 60)).toBe(400);
    }
    const missing = input({ audience: 'course', audienceId: crypto.randomUUID() });
    expect((await admin.post('/announcements', missing)).body.error.code).toBe('INVALID_REFERENCE');
    // The tests in this file run without a mail server.
    const email = await admin.post('/announcements', input({ sendEmail: true }));
    expect(email.body.error.code).toBe('EMAIL_NOT_SET_UP');
    expect(await prisma.announcement.count()).toBe(0);
  });

  it('lets learners read only their own notifications', async () => {
    const admin = await signInAdmin();
    const [learner, other] = [await createUser(), await createUser()];
    await admin.post('/announcements', input({ title: 'First' }));
    await admin.post('/announcements', input({ title: 'Second' }));
    const unread = async (user: typeof learner) =>
      (await inbox(user, 'get', '/unread')).body.unread;

    expect((await request(app).get('/api/v1/me/notifications')).status).toBe(401);
    const { notifications } = (await inbox(learner, 'get')).body;
    expect((await inbox(other, 'put', `/${notifications[0].id}/read`)).status).toBe(404);
    expect((await inbox(learner, 'put', `/${notifications[0].id}/read`)).status).toBe(204);
    expect(await unread(learner)).toBe(1);
    expect((await inbox(learner, 'get', '?show=unread')).body).toMatchObject({ total: 1, unread: 1 });
    expect((await inbox(learner, 'put', '/read')).status).toBe(204);
    expect(await unread(learner)).toBe(0);
    expect(await unread(other)).toBe(2);
    const noCsrf = await request(app)
      .put('/api/v1/me/notifications/read')
      .set('Cookie', cookiesFor(other));
    expect(noCsrf.status).toBe(403);
  });
});

describe('Quizzes', () => {
  const QUESTIONS = [
    { prompt: 'Two plus two?', options: ['3', '4'], correct: 1, explanation: 'Count them.' },
    { prompt: 'Sky?', options: ['Blue', 'Green', 'Red'], correct: 0, explanation: null },
  ];
  async function setUp(settings: Body = {}) {
    const admin = await signInAdmin();
    const [learner, course] = [await createUser(), await createCourse()];
    const lesson = await createLesson(course.id);
    await prisma.lesson.update({ where: { id: lesson.id }, data: { type: 'quiz' } });
    await prisma.enrollment.create({ data: { userId: learner.id, courseId: course.id } });
    const input = (over: Body = {}): Body => ({
      passingPct: 60,
      durationMin: null,
      maxAttempts: null,
      questions: QUESTIONS,
      ...over,
    });
    const save = (over: Body = {}) => admin.put(`/lessons/${lesson.id}/quiz`, input(over));
    expect((await save(settings)).status).toBe(204);
    const call = (user: { id: string; role: UserRole }) => (
      method: 'get' | 'post' | 'put',
      path: string,
      body?: Body,
    ) =>
      request(app)
        [method](`/api/v1${path}`)
        .set('Cookie', cookiesFor(user))
        .set('X-CSRF-Token', CSRF)
        .send(body);
    const as = call(learner);
    const start = async () => (await as('post', `/lessons/${lesson.id}/quiz/attempts`)).body.attempt;
    const submit = (id: string, answers: (number | null)[]) =>
      as('post', `/quiz-attempts/${id}/submit`, { answers });
    const overview = async () => (await as('get', `/lessons/${lesson.id}/quiz`)).body.overview;
    return { admin, learner, course, lesson, save, call, as, start, submit, overview };
  }

  it('never sends right answers before the learner is done with the quiz', async () => {
    const { as, start, submit, lesson } = await setUp();
    const started = await as('post', `/lessons/${lesson.id}/quiz/attempts`);
    for (const secret of ['correct', 'explanation', 'Count them']) {
      expect(started.text).not.toContain(secret);
    }
    const { id } = started.body.attempt;
    const failed = (await submit(id, [0, 0])).body.attempt;
    expect(failed).toMatchObject({ scorePct: 50, passed: false, correctCount: 1 });
    expect(failed.questions[0]).toMatchObject({ right: false, correct: null, explanation: null });

    const passed = (await submit((await start()).id, [1, 0])).body.attempt;
    expect(passed).toMatchObject({ scorePct: 100, passed: true });
    expect(passed.questions[0]).toMatchObject({ correct: 1, explanation: 'Count them.' });
    expect((await as('get', `/quiz-attempts/${id}`)).body.attempt.questions[0].correct).toBe(1);
  });

  it('completes the lesson by passing, never by clicking', async () => {
    const { as, start, submit, lesson, learner } = await setUp();
    const click = () => as('post', `/lessons/${lesson.id}/complete`);
    expect((await click()).body.error.code).toBe('QUIZ_NOT_PASSED');
    await submit((await start()).id, [0, 1]);
    expect((await click()).status).toBe(409);
    await submit((await start()).id, [1, 0]);
    const enrollment = await prisma.enrollment.findFirstOrThrow({ where: { userId: learner.id } });
    expect(enrollment.status).toBe('completed');
    expect((await click()).status).toBe(200);
  });

  it('opens one attempt at a time, and counts them', async () => {
    const { as, start, submit, overview, lesson } = await setUp({ maxAttempts: 2 });
    const both = await Promise.all([start(), start()]);
    expect(both[0].id).toBe(both[1].id);
    await as('put', `/quiz-attempts/${both[0].id}/answers`, { answers: [1, null] });
    expect((await start()).answers).toEqual([1, null]);

    const [first, second] = await Promise.all([
      submit(both[0].id, [0, 1]),
      submit(both[0].id, [0, 1]),
    ]);
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(await overview()).toMatchObject({ attemptsLeft: 1, inProgress: false });
    // Handing in again cannot improve the result.
    expect((await submit(both[0].id, [1, 0])).body.attempt.scorePct).toBe(0);
    const last = (await submit((await start()).id, [0, 1])).body.attempt;
    expect(last.questions[0].correct).toBe(1);
    const none = await as('post', `/lessons/${lesson.id}/quiz/attempts`);
    expect(none.body.error.code).toBe('NO_ATTEMPTS_LEFT');
  });

  it('keeps the time itself, and scores what was saved when it runs out', async () => {
    const { as, start, submit, overview } = await setUp({ durationMin: 10 });
    const { id, secondsLeft } = await start();
    expect(secondsLeft).toBeGreaterThan(590);
    await as('put', `/quiz-attempts/${id}/answers`, { answers: [1, null] });
    await prisma.quizAttempt.updateMany({ data: { expiresAt: new Date(Date.now() - 60_000) } });
    const late = (await submit(id, [1, 0])).body.attempt;
    expect(late).toMatchObject({ finished: true, scorePct: 50, passed: false });
    expect(await overview()).toMatchObject({ inProgress: false, passed: false });
  });

  it('keeps the questions of an attempt when the quiz changes', async () => {
    const { start, submit, save } = await setUp();
    const { id } = await start();
    await save({ passingPct: 100, questions: [QUESTIONS[1]] });
    const { attempt } = (await submit(id, [1, 1])).body;
    expect(attempt).toMatchObject({ scorePct: 50, passingPct: 60 });
    expect(attempt.questions).toHaveLength(2);
  });

  it("refuses strangers, other people's attempts and impossible answers", async () => {
    const { as, call, start, submit, lesson, learner, course } = await setUp();
    const stranger = call(await createUser());
    expect((await stranger('post', `/lessons/${lesson.id}/quiz/attempts`)).status).toBe(403);
    expect((await stranger('get', '/me/quizzes')).body.quizzes).toEqual([]);
    const { id } = await start();
    const classmate = await createUser();
    await prisma.enrollment.create({ data: { userId: classmate.id, courseId: course.id } });
    expect((await call(classmate)('get', `/quiz-attempts/${id}`)).status).toBe(404);
    for (const answers of [[1], [1, 0, 0], [1, 9], [1, -1], ['1', 0]]) {
      expect((await submit(id, answers as number[])).status, String(answers)).toBe(400);
    }
    expect((await as('get', '/me/quizzes')).body.quizzes).toMatchObject([
      { lessonId: lesson.id, overview: { inProgress: true } },
    ]);
    await prisma.enrollment.updateMany({
      where: { userId: learner.id },
      data: { status: 'revoked' },
    });
    expect((await submit(id, [1, 0])).status).toBe(403);
    expect((await request(app).get('/api/v1/me/quizzes')).status).toBe(401);
  });

  it('refuses broken quizzes, and quizzes on other lessons', async () => {
    const { admin, course, save } = await setUp();
    const question = (over: Body) => ({ questions: [{ ...QUESTIONS[0], ...over }] });
    for (const over of [
      { questions: [] },
      question({ correct: 2 }),
      question({ options: ['one'] }),
      question({ options: ['same', 'same'] }),
      question({ prompt: ' ' }),
      { passingPct: 0 },
      { durationMin: 0 },
    ]) {
      expect((await save(over)).status, JSON.stringify(over)).toBe(400);
    }
    const video = await createLesson(course.id);
    expect((await admin.get(`/lessons/${video.id}/quiz`)).status).toBe(404);
  });
});

describe('Assignments', () => {
  const task = (over: Body = {}): Body => ({
    instructions: 'Audit the sample API and write down what you find.',
    maxScore: 100,
    passingScore: 50,
    dueDays: 7,
    ...over,
  });
  async function setUp() {
    const admin = await signInAdmin();
    const [learner, course] = [await createUser(), await createCourse()];
    const lesson = await createLesson(course.id);
    await prisma.lesson.update({ where: { id: lesson.id }, data: { type: 'assignment' } });
    await prisma.enrollment.create({ data: { userId: learner.id, courseId: course.id } });
    expect((await admin.put(`/lessons/${lesson.id}/assignment`, task())).status).toBe(204);
    const call = (user: { id: string; role: UserRole }) => (
      method: 'get' | 'post' | 'put',
      path: string,
      body?: Body,
    ) =>
      request(app)
        [method](`/api/v1${path}`)
        .set('Cookie', cookiesFor(user))
        .set('X-CSRF-Token', CSRF)
        .send(body);
    const as = call(learner);
    const path = `/lessons/${lesson.id}/assignment`;
    const handIn = (text = 'My findings are these.') => as('post', `${path}/submissions`, { text });
    const waiting = async () => (await admin.get('/submissions?status=waiting')).body.submissions;
    const grade = async (score: number, feedback = 'Look at the second endpoint again.') =>
      admin.put(`/submissions/${(await waiting())[0].id}/grade`, { score, feedback });
    return { admin, learner, course, lesson, call, as, path, handIn, waiting, grade };
  }

  it('goes from draft to feedback to a second try that passes', async () => {
    const { admin, learner, as, path, handIn, waiting, grade, lesson } = await setUp();
    await as('put', `${path}/draft`, { text: 'Half an idea' });
    expect((await as('get', path)).body.assignment).toMatchObject({
      status: 'open',
      draft: 'Half an idea',
    });
    // Drafts are private.
    expect((await admin.get('/submissions')).body.total).toBe(0);
    expect((await as('get', '/me/dashboard')).body.stats.pendingAssignments).toBe(1);

    expect((await handIn()).body.assignment).toMatchObject({ status: 'waiting', draft: null });
    expect((await handIn()).body.error.code).toBe('ALREADY_SUBMITTED');
    expect((await as('put', `${path}/draft`, { text: 'More' })).status).toBe(409);
    expect((await admin.get('/dashboard')).body.submissionsToGrade).toBe(1);
    expect((await as('get', '/me/dashboard')).body.stats.pendingAssignments).toBe(0);

    expect((await grade(40)).status).toBe(204);
    expect((await as('get', path)).body.assignment).toMatchObject({
      status: 'returned',
      submissions: [{ score: 40, passed: false, feedback: 'Look at the second endpoint again.' }],
    });
    expect((await as('post', `/lessons/${lesson.id}/complete`)).body.error.code).toBe(
      'ASSIGNMENT_NOT_PASSED',
    );
    await handIn('Better findings now.');
    const [second] = await waiting();
    const opened = (await admin.get(`/submissions/${second.id}`)).body.submission;
    expect(opened).toMatchObject({ text: 'Better findings now.', earlier: [{ score: 40 }] });
    await grade(50);
    expect((await as('get', '/me/assignments')).body.assignments).toMatchObject([
      { lessonId: lesson.id, assignment: { status: 'passed', score: 50, maxScore: 100 } },
    ]);
    const enrollment = await prisma.enrollment.findFirstOrThrow({ where: { userId: learner.id } });
    expect(enrollment.status).toBe('completed');
    expect((await handIn()).status).toBe(409);
    const told = await prisma.notification.findMany({ orderBy: { createdAt: 'asc' } });
    expect(told.map((n) => n.body!.slice(0, 18))).toEqual(['You got 40 of 100.', 'You got 50 of 100.']);
    const { logs } = (await admin.get('/audit-log?area=submissions')).body;
    expect(logs[0]).toMatchObject({ action: 'submission.graded', metadata: { score: 50 } });
    expect(JSON.stringify(logs)).not.toContain('findings');
  });

  it('takes one hand-in when the button is clicked twice', async () => {
    const { handIn } = await setUp();
    const results = await Promise.all([handIn(), handIn()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.submission.count()).toBe(1);
  });

  it('counts the due date from joining, and still takes late work', async () => {
    const { learner, as, path, handIn, waiting } = await setUp();
    await prisma.enrollment.updateMany({
      where: { userId: learner.id },
      data: { enrolledAt: new Date(Date.now() - 8 * 86_400_000) },
    });
    expect((await handIn()).body.assignment.submissions[0].late).toBe(true);
    expect((await waiting())[0].late).toBe(true);
    expect(new Date((await as('get', path)).body.assignment.dueAt).getTime()).toBeLessThan(Date.now());
  });

  it('corrects a grade without taking a completed lesson away', async () => {
    const { admin, learner, handIn, waiting, as, path } = await setUp();
    await handIn();
    const [{ id }] = await waiting();
    const set = (score: number) => admin.put(`/submissions/${id}/grade`, { score, feedback: null });
    expect((await set(101)).body.error.code).toBe('SCORE_TOO_HIGH');
    await set(80);
    await set(30);
    expect((await as('get', path)).body.assignment.status).toBe('returned');
    const done = await prisma.lessonProgress.findFirstOrThrow({ where: { userId: learner.id } });
    expect(done.status).toBe('completed');
  });

  it("refuses strangers, and hides one learner's work from another", async () => {
    const { call, path, handIn, course, admin, lesson } = await setUp();
    await handIn('Only for the teacher.');
    expect((await call(await createUser())('get', path)).status).toBe(403);
    const classmate = await createUser();
    await prisma.enrollment.create({ data: { userId: classmate.id, courseId: course.id } });
    const seen = await call(classmate)('get', path);
    expect(seen.body.assignment).toMatchObject({ status: 'open', submissions: [] });
    expect((await request(app).get(`/api/v1${path}`)).status).toBe(401);
    expect((await call(classmate)('post', `${path}/submissions`, { text: 'x' })).status).toBe(400);
    for (const over of [{ passingScore: 101 }, { instructions: '' }, { dueDays: 0 }]) {
      expect((await admin.put(`/lessons/${lesson.id}/assignment`, task(over))).status).toBe(400);
    }
  });
});

describe('Live sessions', () => {
  const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
  async function setUp() {
    const admin = await signInAdmin();
    const [learner, stranger, course] = [await createUser(), await createUser(), await createCourse()];
    await prisma.enrollment.create({ data: { userId: learner.id, courseId: course.id } });
    const input = (over: Body = {}): Body => ({
      courseId: course.id,
      title: 'Q&A',
      startsAt: inHours(48),
      durationMin: 60,
      joinUrl: 'https://meet.example.test/abc',
      ...over,
    });
    return { admin, learner, stranger, course, input };
  }
  const told = async (user: { id: string }) =>
    (
      await prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: [{ createdAt: 'asc' }],
      })
    ).map((n) => n.title);

  it('reminds only enrolled learners, once a day and once an hour before', async () => {
    const { admin, learner, stranger, input } = await setUp();
    const created = await admin.post('/live-sessions', input());
    expect(created.status).toBe(201);
    await sendSessionReminders();
    expect(await told(learner)).toEqual([]);

    const moveTo = (hours: number) =>
      prisma.liveSession.updateMany({ data: { startsAt: new Date(inHours(hours)) } });
    await moveTo(23);
    await Promise.all([sendSessionReminders(), sendSessionReminders()]);
    expect(await told(learner)).toEqual(['Live session: Q&A']);
    await moveTo(0.9);
    await sendSessionReminders();
    await sendSessionReminders();
    expect(await told(learner)).toEqual(['Live session: Q&A', 'Starting soon: Q&A']);
    expect(await told(stranger)).toEqual([]);
  });

  it('sends one reminder for a session planned at short notice, and none for old ones', async () => {
    const { admin, learner, input } = await setUp();
    await admin.post('/live-sessions', input({ startsAt: inHours(0.5) }));
    await sendSessionReminders();
    expect(await told(learner)).toEqual(['Starting soon: Q&A']);
    await prisma.liveSession.updateMany({
      data: { startsAt: new Date(0), dayReminderAt: null, hourReminderAt: null },
    });
    await sendSessionReminders();
    expect(await told(learner)).toHaveLength(1);
  });

  it('tells learners when the time changes or it is cancelled', async () => {
    const { admin, learner, input } = await setUp();
    await admin.post('/live-sessions', input());
    const { id } = await prisma.liveSession.findFirstOrThrow();
    const startsAt = (await prisma.liveSession.findFirstOrThrow()).startsAt.toISOString();
    const change = (over: Body) => admin.put(`/live-sessions/${id}`, input({ startsAt, ...over }));
    expect((await change({ title: 'Renamed' })).status).toBe(204);
    expect((await change({ startsAt: inHours(72) })).status).toBe(204);
    expect((await admin.put(`/live-sessions/${id}/cancel`)).status).toBe(204);
    expect((await admin.put(`/live-sessions/${id}/cancel`)).status).toBe(409);
    expect((await admin.put(`/live-sessions/${id}`, input())).status).toBe(409);
    // A new title alone is not worth a message.
    expect(await told(learner)).toEqual(['New time: Q&A', 'Cancelled: Q&A']);
    const mine = await request(app).get('/api/v1/me/live-sessions').set('Cookie', cookiesFor(learner));
    expect(mine.body.sessions).toEqual([]);
    expect((await admin.get('/live-sessions?status=cancelled')).body.sessions).toMatchObject([
      { status: 'cancelled', learnerCount: 1 },
    ]);
  });

  it('accepts only secure links and future times', async () => {
    const { admin, input } = await setUp();
    for (const over of [
      { joinUrl: 'http://meet.example.test' },
      { joinUrl: 'javascript:alert(1)' },
      { startsAt: inHours(-1) },
      { durationMin: 0 },
      { title: '' },
      { hostId: crypto.randomUUID() },
    ]) {
      expect((await admin.post('/live-sessions', input(over))).status, JSON.stringify(over)).toBe(400);
    }
    const unknown = input({ courseId: crypto.randomUUID() });
    expect((await admin.post('/live-sessions', unknown)).status).toBe(404);
  });
});

describe('Contact form', () => {
  const message = {
    name: 'Priya Shah',
    email: 'priya@example.test',
    phone: '',
    topic: 'courses',
    message: 'Is there a weekend batch?',
    website: '',
  };
  const send = (over: Body = {}) =>
    request(app).post('/api/v1/contact').send({ ...message, ...over });

  it('keeps messages for administrators, who mark them as handled', async () => {
    expect((await send()).status).toBe(201);
    const admin = await signInAdmin();
    expect((await admin.get('/dashboard')).body.newMessages).toBe(1);
    const [saved] = (await admin.get('/messages?status=new')).body.messages;
    expect(saved).toMatchObject({ name: 'Priya Shah', phone: null, handledAt: null });

    expect((await admin.put(`/messages/${saved.id}`, { handled: true })).status).toBe(204);
    expect((await admin.get('/messages?status=new')).body.total).toBe(0);
    expect((await admin.get('/messages?status=handled&q=weekend')).body.total).toBe(1);
    expect((await admin.delete(`/messages/${saved.id}`)).status).toBe(204);
    expect((await admin.put(`/messages/${saved.id}`, { handled: true })).status).toBe(404);
    const { logs } = (await admin.get('/audit-log?area=messages')).body;
    expect(logs.map((l: { action: string }) => l.action)).toEqual([
      'message.deleted',
      'message.handled',
    ]);
    // The log outlives the message, so it must not keep what the person wrote.
    expect(JSON.stringify(logs)).not.toContain('Priya');
  });

  it('quietly drops messages from bots, and refuses incomplete ones', async () => {
    expect((await send({ website: 'https://spam.example' })).status).toBe(201);
    for (const over of [
      { email: 'nope' },
      { name: '' },
      { message: 'x'.repeat(3001) },
      { topic: 'other' },
      { handledAt: new Date().toISOString() },
    ]) {
      resetLimits();
      expect((await send(over)).status, JSON.stringify(over).slice(0, 40)).toBe(400);
    }
    expect(await prisma.contactMessage.count()).toBe(0);
  });

  it('stops floods', async () => {
    for (let i = 0; i < 5; i++) expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(429);
  });
});

describe('Certificate check', () => {
  it('shows only what is needed, for valid and withdrawn certificates', async () => {
    const [user, course] = [await createUser(), await createCourse()];
    const { id } = await prisma.certificate.create({
      data: {
        userId: user.id,
        courseId: course.id,
        certificateNo: 'JSK-1',
        verificationCode: 'a'.repeat(32),
      },
    });
    const check = (code: string) => request(app).get(`/api/v1/certificates/verify/${code}`);
    const res = await check('a'.repeat(32));
    expect(Object.keys(res.body.certificate).sort()).toEqual(
      ['certificateNo', 'status', 'issuedAt', 'recipientName', 'courseTitle'].sort(),
    );
    await prisma.certificate.update({ where: { id }, data: { status: 'revoked' } });
    expect((await check('a'.repeat(32))).body.certificate.status).toBe('revoked');
    expect((await check('b'.repeat(32))).status).toBe(404);
  });
});

describe('Platform settings', () => {
  const contact = {
    supportEmail: 'help@example.test',
    supportPhone: '+91 98765 43210',
    supportHours: 'Monday to Friday, 10 AM to 6 PM',
    address: '1 Main Road\nBengaluru',
  };
  const shown = async () => (await request(app).get('/api/v1/contact-details')).body.contact;

  it('shows saved contact details to visitors, and logs only real changes', async () => {
    const admin = await signInAdmin();
    expect(Object.values(await shown())).toEqual([null, null, null, null]);
    expect((await admin.put('/settings', contact)).status).toBe(200);
    expect(await shown()).toEqual(contact);

    await admin.put('/settings', contact);
    await admin.put('/settings', { ...contact, supportPhone: null, supportHours: ' ' });
    expect(await shown()).toMatchObject({ supportPhone: null, supportHours: null });
    const { logs } = (await admin.get('/audit-log?area=settings')).body;
    expect(logs.map((l: { metadata: { changed: string[] } }) => l.metadata.changed)).toEqual([
      ['supportPhone', 'supportHours'],
      ['supportEmail', 'supportPhone', 'supportHours', 'address'],
    ]);
  });

  it('refuses bad details and unknown settings', async () => {
    const admin = await signInAdmin();
    for (const over of [{ supportEmail: 'nope' }, { supportPhone: 'call us' }, { razorpayKey: 'x' }]) {
      expect((await admin.put('/settings', { ...contact, ...over })).status).toBe(400);
    }
  });

  it('says what is set up without showing any secret', async () => {
    const res = await (await signInAdmin()).get('/settings');
    expect(Object.keys(res.body.connections).sort()).toEqual(
      ['email', 'emailFrom', 'razorpay', 'webhookUrl'].sort(),
    );
    for (const secret of ['RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'JWT_ACCESS_SECRET']) {
      expect(res.text).not.toContain(process.env[secret]);
    }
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
