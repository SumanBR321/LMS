import type { Prisma } from '@prisma/client';
import type { Request } from 'express';

/**
 * Records an admin action. Pass the transaction that makes the change, so that a change is never
 * saved without its log entry.
 */
export async function audit(
  tx: Prisma.TransactionClient,
  req: Request,
  action: string,
  entity: { type: string; id: string },
  metadata: Prisma.InputJsonObject = {},
): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: req.auth!.sub,
      action,
      entityType: entity.type,
      entityId: entity.id,
      metadata,
      ip: req.ip ?? null,
    },
  });
}
