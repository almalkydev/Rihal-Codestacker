import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";
import { Prisma } from ".prisma/client";

export async function POST(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN") {
    return forbiddenResponse("Only admins can run cleanup");
  }


  const config = await prisma.systemConfig.findUnique({
    where: { key: "retention_days" },
  });
  const retentionDays = config ? parseInt(config.value, 10) : 30;


  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - retentionDays);


  const expiredSlots = await prisma.slot.findMany({
    where: {
      deletedAt: { not: null, lte: cutoff },
    },
    select: { id: true, branchId: true },
  });

  if (expiredSlots.length === 0) {
    return jsonResponse({
      message: "No expired slots to clean up",
      deletedCount: 0,
    });
  }

  const slotIds = expiredSlots.map((s) => s.id);



  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {

    await tx.appointment.updateMany({
      where: { slotId: { in: slotIds } },
      data: { slotId: null },
    });


    await tx.slot.deleteMany({
      where: { id: { in: slotIds } },
    });
  });


  for (const slot of expiredSlots) {
    await createAuditLog({
      action: "SLOT_HARD_DELETED",
      actorId: user.id,
      actorRole: user.role,
      targetEntity: "Slot",
      targetEntityId: slot.id,
      branchId: slot.branchId,
      metadata: { retentionDays, cutoffDate: cutoff.toISOString() },
    });
  }
  return jsonResponse({
    message: `Cleaned up ${expiredSlots.length} expired slot(s)`,
    deletedCount: expiredSlots.length,
    slotIds,
  });
}
