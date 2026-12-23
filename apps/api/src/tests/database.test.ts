import crypto from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { UserRole } from '@prisma/client';
import { createApp } from '../app.js';
import { prisma } from '../db/prisma.js';
import { defaultApiLimiter } from '../middleware/rateLimit.js';
import { generateOpaqueToken, hashPassword, hashToken, signAccessToken } from '../lib/crypto.js';

const app = createApp();
const CSRF = 'test-csrf-token';
const PRICE = 49900n;

beforeEach(async () => {
  // Tests share one address, so without this they would use up each other's request limit.
  for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) defaultApiLimiter.resetKey(ip);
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
      ['get', '/audit-log'],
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
