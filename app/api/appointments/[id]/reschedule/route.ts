import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse, checkRescheduleRateLimit } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";
import { Prisma } from ".prisma/client";


export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const body = await request.json();
  const { newSlotId } = body;

  if (!newSlotId) {
    return errorResponse("newSlotId is required");
  }

  const appointment = await prisma.appointment.findUnique({
    where: { id },
  });

  if (!appointment) {
    return errorResponse("Appointment not found", 404);
  }


  if (user.role === "CUSTOMER" && appointment.customerId !== user.id) {
    return forbiddenResponse("You can only reschedule your own appointments");
  }
  if (user.role === "STAFF") {
    return forbiddenResponse("Staff cannot reschedule appointments");
  }
  if (
    user.role === "BRANCH_MANAGER" &&
    appointment.branchId !== user.managedBranchId
  ) {
    return forbiddenResponse("You can only manage appointments in your branch");
  }

  if (appointment.status === "CANCELLED" || appointment.status === "COMPLETED") {
    return errorResponse(
      `Cannot reschedule a ${appointment.status.toLowerCase()} appointment`,
      409
    );
  }


  if (user.role === "CUSTOMER") {
    const rateLimit = await checkRescheduleRateLimit(id);
    if (!rateLimit.allowed && rateLimit.lastRescheduled) {
      const minutesAgo = Math.floor(
        (Date.now() - rateLimit.lastRescheduled.getTime()) / 1000 / 60
      );
      return errorResponse(
        `You can only reschedule once per hour. Last rescheduled ${minutesAgo} minutes ago. Please try again later.`,
        429
      );
    }
  }

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {

      const newSlot = await tx.slot.findUnique({ where: { id: newSlotId } });
      if (!newSlot) throw new Error("New slot not found");
      if (newSlot.deletedAt) throw new Error("New slot has been deleted");
      if (newSlot.isBooked) throw new Error("New slot is already booked");


      if (newSlot.branchId !== appointment.branchId) {
        throw new Error("New slot must be in the same branch");
      }
      if (newSlot.serviceTypeId !== appointment.serviceTypeId) {
        throw new Error("New slot must be for the same service type");
      }


      if (appointment.slotId) {
        await tx.slot.update({
          where: { id: appointment.slotId },
          data: { isBooked: false },
        });
      }


      await tx.slot.update({
        where: { id: newSlotId },
        data: { isBooked: true },
      });


      return tx.appointment.update({
        where: { id },
        data: { slotId: newSlotId },
        include: {
          branch: { select: { id: true, name: true } },
          serviceType: { select: { id: true, name: true } },
          slot: { select: { id: true, date: true, startTime: true, endTime: true } },
        },
      });
    });

    await createAuditLog({
      action: "APPOINTMENT_RESCHEDULED",
      actorId: user.id,
      actorRole: user.role,
      targetEntity: "Appointment",
      targetEntityId: id,
      branchId: appointment.branchId,
      metadata: {
        oldSlotId: appointment.slotId,
        newSlotId,
      },
    });

    return jsonResponse({ message: "Appointment rescheduled", appointment: result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Reschedule failed";
    return errorResponse(message, 409);
  }
}
