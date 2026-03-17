import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";


export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role === "CUSTOMER") {
    return forbiddenResponse("Customers cannot update appointment status");
  }

  const { id } = await params;
  const body = await request.json();
  const { status } = body;

  const validStatuses = ["CHECKED_IN", "NO_SHOW", "COMPLETED"];
  if (!status || !validStatuses.includes(status)) {
    return errorResponse(
      `status must be one of: ${validStatuses.join(", ")}`
    );
  }

  const appointment = await prisma.appointment.findUnique({
    where: { id },
  });

  if (!appointment) {
    return errorResponse("Appointment not found", 404);
  }


  if (user.role === "STAFF" && appointment.staffId !== user.staffId) {
    return forbiddenResponse("You can only update your assigned appointments");
  }
  if (
    user.role === "BRANCH_MANAGER" &&
    appointment.branchId !== user.managedBranchId
  ) {
    return forbiddenResponse("You can only manage appointments in your branch");
  }

  if (appointment.status === "CANCELLED") {
    return errorResponse("Cannot update a cancelled appointment", 409);
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data: { status },
  });

  await createAuditLog({
    action: "APPOINTMENT_STATUS_UPDATED",
    actorId: user.id,
    actorRole: user.role,
    targetEntity: "Appointment",
    targetEntityId: id,
    branchId: appointment.branchId,
    metadata: { oldStatus: appointment.status, newStatus: status },
  });

  return jsonResponse(updated);
}
