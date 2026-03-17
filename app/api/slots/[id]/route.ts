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

  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can update slots");
  }

  const { id } = await params;
  const body = await request.json();

  const slot = await prisma.slot.findUnique({ where: { id } });
  if (!slot) return errorResponse("Slot not found", 404);
  if (slot.deletedAt) return errorResponse("Cannot update a deleted slot", 409);

  if (user.role === "BRANCH_MANAGER" && slot.branchId !== user.managedBranchId) {
    return forbiddenResponse("You can only update slots in your branch");
  }

  const data: Record<string, unknown> = {};
  if (body.date) data.date = new Date(body.date);
  if (body.startTime) data.startTime = new Date(`1970-01-01T${body.startTime}:00.000Z`);
  if (body.endTime) data.endTime = new Date(`1970-01-01T${body.endTime}:00.000Z`);
  if (body.serviceTypeId) data.serviceTypeId = body.serviceTypeId;

  const updated = await prisma.slot.update({ where: { id }, data });

  await createAuditLog({
    action: "SLOT_UPDATED",
    actorId: user.id,
    actorRole: user.role,
    targetEntity: "Slot",
    targetEntityId: id,
    branchId: slot.branchId,
    metadata: body,
  });

  return jsonResponse(updated);
}


export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can delete slots");
  }

  const { id } = await params;

  const slot = await prisma.slot.findUnique({ where: { id } });
  if (!slot) return errorResponse("Slot not found", 404);

  if (user.role === "BRANCH_MANAGER" && slot.branchId !== user.managedBranchId) {
    return forbiddenResponse("You can only delete slots in your branch");
  }

  if (slot.deletedAt) {
    return errorResponse("Slot is already deleted", 409);
  }

  await prisma.slot.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await createAuditLog({
    action: "SLOT_DELETED",
    actorId: user.id,
    actorRole: user.role,
    targetEntity: "Slot",
    targetEntityId: id,
    branchId: slot.branchId,
  });

  return jsonResponse({ message: "Slot soft-deleted" });
}
