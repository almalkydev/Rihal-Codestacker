import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";
import { Prisma } from ".prisma/client";


export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  const appointment = await prisma.appointment.findUnique({
    where: { id },
  });

  if (!appointment) {
    return errorResponse("Appointment not found", 404);
  }


  if (user.role === "CUSTOMER" && appointment.customerId !== user.id) {
    return forbiddenResponse("You can only cancel your own appointments");
  }
  if (user.role === "STAFF") {
    return forbiddenResponse("Staff cannot cancel appointments");
  }
  if (
    user.role === "BRANCH_MANAGER" &&
    appointment.branchId !== user.managedBranchId
  ) {
    return forbiddenResponse("You can only manage appointments in your branch");
  }

  if (appointment.status === "CANCELLED") {
    return errorResponse("Appointment is already cancelled", 409);
  }

  if (appointment.status === "COMPLETED") {
    return errorResponse("Cannot cancel a completed appointment", 409);
  }

  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const updated = await tx.appointment.update({
      where: { id },
      data: { status: "CANCELLED" },
    });

    if (appointment.slotId) {
      await tx.slot.update({
        where: { id: appointment.slotId },
        data: { isBooked: false },
      });
    }
    return updated;
  });
  await createAuditLog({
    action: "APPOINTMENT_CANCELLED",
    actorId: user.id,
    actorRole: user.role,
    targetEntity: "Appointment",
    targetEntityId: id,
    branchId: appointment.branchId,
  });

  return jsonResponse({ message: "Appointment cancelled", appointment: result });
}
