import { execSync } from 'node:child_process';
import './setup-env.js';

/**
 * The API for the browser tests (`npm run test:e2e`), on a database of its own that is emptied and
 * filled again at every start.
 */
const url = new URL(process.env.DATABASE_URL!);
url.pathname = url.pathname.replace(/_test$/, '_e2e_test');
process.env.DATABASE_URL = url.toString();
process.env.PORT = '4000';
// The tests send their own client address, so they do not use up each other's request limits.
process.env.TRUST_PROXY_HOPS = '1';

const password = process.env.E2E_PASSWORD;
if (!password) throw new Error('E2E_PASSWORD is not set. Start this through npm run test:e2e');

const run = (command: string) => execSync(command, { env: process.env, stdio: 'pipe' });
run('npx prisma migrate deploy');

const { prisma } = await import('../db/prisma.js');
const { hashPassword } = await import('../lib/crypto.js');

await prisma.$executeRaw`TRUNCATE "User", "Category", "Course", "Bundle", "Coupon", "WebhookEvent",
  "AuditLog", "Announcement", "SiteSetting", "ContactMessage", "LoginThrottle" CASCADE`;
run('npx tsx src/db/seed-sample.ts');

const passwordHash = await hashPassword(password);
const createUser = (name: string, over = {}) =>
  prisma.user.create({
    data: {
      email: `${name}@example.test`,
      fullName: `${name[0]!.toUpperCase()}${name.slice(1)} Tester`,
      phone: '9876543210',
      passwordHash,
      status: 'active',
      emailVerifiedAt: new Date(),
      ...over,
    },
  });
await createUser('admin', { role: 'admin' });
await createUser('guard', { role: 'admin' });
// Opens every page in a row, which would use up the request limit of the accounts above.
await createUser('auditor', { role: 'admin' });
const reader = await createUser('reader');
const learner = await createUser('learner');

const course = await prisma.course.findFirstOrThrow({
  where: { slug: 'cybersecurity-ethical-hacking' },
});
await prisma.enrollment.createMany({
  data: [learner, reader].map((user) => ({ userId: user.id, courseId: course.id })),
});
await prisma.order.create({
  data: {
    userId: learner.id,
    status: 'paid',
    subtotalPaise: course.pricePaise,
    totalPaise: course.pricePaise,
    idempotencyKey: 'e2e',
    razorpayOrderId: 'order_e2e',
    items: {
      create: {
        itemType: 'course',
        itemId: course.id,
        title: course.title,
        pricePaise: course.pricePaise,
      },
    },
    payments: {
      create: {
        razorpayPaymentId: 'pay_e2e',
        method: 'upi',
        status: 'captured',
        amountPaise: course.pricePaise,
        capturedAt: new Date(),
      },
    },
  },
});
await prisma.certificate.create({
  data: {
    userId: learner.id,
    courseId: course.id,
    certificateNo: 'JSK-E2E-1',
    verificationCode: 'e2e-certificate-code',
  },
});

await import('../server.js');
