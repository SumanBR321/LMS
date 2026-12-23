import '../config/load-env.js';
import { prisma } from './prisma.js';

/**
 * Turns two-step login off for an administrator who lost both the phone and the recovery codes:
 * `npm run admin:reset-2fa -- person@example.com`. Needs access to the server, on purpose.
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Give the administrator\'s email address');
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role !== 'admin') throw new Error('No administrator has this email address');

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { totpSecret: null, totpEnabledAt: null, recoveryCodes: [] },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: { action: 'user.two_step_login_reset', entityType: 'user', entityId: user.id },
    }),
  ]);
  console.log('Two-step login is off for this administrator. They were logged out everywhere.');
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
