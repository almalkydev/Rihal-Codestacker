import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";


export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can assign staff");
  }

  const { id: staffId } = await params;
  const body = await request.json();
  const { serviceTypeId } = body;

  if (!serviceTypeId) {
    return errorResponse("serviceTypeId is required");
  }


  const staff = await prisma.staff.findUnique({ where: { id: staffId } });
  if (!staff) return errorResponse("Staff not found", 404);


  if (
    user.role === "BRANCH_MANAGER" &&
    staff.branchId !== user.managedBranchId
  ) {
    return forbiddenResponse("You can only assign staff in your branch");
  }


  const serviceType = await prisma.serviceType.findUnique({
    where: { id: serviceTypeId },
  });
  if (!serviceType) return errorResponse("Service type not found", 404);
  if (serviceType.branchId !== staff.branchId) {
    return errorResponse("Service type must be in the same branch as the staff");
  }


  const link = await prisma.staffServiceType.upsert({
    where: {
      staffId_serviceTypeId: { staffId, serviceTypeId },
    },
    update: {},
    create: { staffId, serviceTypeId },
  });

  await createAuditLog({
    action: "STAFF_ASSIGNED",
    actorId: user.id,
    actorRole: user.role,
    targetEntity: "StaffServiceType",
    targetEntityId: link.id,
    branchId: staff.branchId,
    metadata: { staffId, serviceTypeId },
  });

  return jsonResponse({ message: "Staff assigned to service", link }, 201);
}


export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can unassign staff");
  }

  const { id: staffId } = await params;
  const body = await request.json();
  const { serviceTypeId } = body;

  if (!serviceTypeId) {
    return errorResponse("serviceTypeId is required");
  }

  const staff = await prisma.staff.findUnique({ where: { id: staffId } });
  if (!staff) return errorResponse("Staff not found", 404);

  if (
    user.role === "BRANCH_MANAGER" &&
    staff.branchId !== user.managedBranchId
  ) {
    return forbiddenResponse("You can only manage staff in your branch");
  }

  const link = await prisma.staffServiceType.findUnique({
    where: { staffId_serviceTypeId: { staffId, serviceTypeId } },
  });
  if (!link) return errorResponse("Assignment not found", 404);

  await prisma.staffServiceType.delete({ where: { id: link.id } });

  await createAuditLog({
    action: "STAFF_UNASSIGNED",
    actorId: user.id,
    actorRole: user.role,
    targetEntity: "StaffServiceType",
    targetEntityId: link.id,
    branchId: staff.branchId,
    metadata: { staffId, serviceTypeId },
  });

  return jsonResponse({ message: "Staff unassigned from service" });
}
