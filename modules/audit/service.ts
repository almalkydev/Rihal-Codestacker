import { prisma } from "@/lib/prisma";
import { AuditAction, Prisma, Role } from "@prisma/client";

interface CreateAuditLogParams {
  action: AuditAction;
  actorId: string;
  actorRole: Role;
  targetEntity: string;
  targetEntityId: string;
  branchId?: string | null;
  metadata?: Record<string, unknown>;
}
export async function createAuditLog(params: CreateAuditLogParams) {
  return prisma.auditLog.create({
    data: {
      action: params.action,
      actorId: params.actorId,
      actorRole: params.actorRole,
      targetEntity: params.targetEntity,
      targetEntityId: params.targetEntityId,
      branchId: params.branchId ?? null,
      metadata: params.metadata
        ? (params.metadata as Prisma.InputJsonValue)
        : undefined,
    },
  });
}
