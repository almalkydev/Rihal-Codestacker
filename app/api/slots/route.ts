import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse, paginate, getSearchTerm } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";
import { Prisma } from ".prisma/client";

export async function GET(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();
  if (user.role === "CUSTOMER") {
    return forbiddenResponse("Use /api/public/branches/[id]/slots for available slots");
  }

  const { searchParams } = new URL(request.url);
  const { skip, take, response } = paginate(searchParams);
  const branchId = searchParams.get("branchId");
  const serviceTypeId = searchParams.get("serviceTypeId");
  const date = searchParams.get("date");
  const showDeleted = searchParams.get("includeDeleted") === "true";

  const where: Prisma.SlotWhereInput = {};
  if (user.role === "BRANCH_MANAGER") where.branchId = user.managedBranchId!;
  else if (user.role === "STAFF") where.branchId = user.staffBranchId!;
  if (branchId && user.role === "ADMIN") where.branchId = branchId;
  if (serviceTypeId) where.serviceTypeId = serviceTypeId;
  if (date) where.date = new Date(date);
  if (!showDeleted || user.role !== "ADMIN") where.deletedAt = null;

  const [slots, total] = await Promise.all([
    prisma.slot.findMany({
      where,
      skip,
      take,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      include: { branch: { select: { id: true, name: true } }, serviceType: { select: { id: true, name: true } } },
    }),
    prisma.slot.count({ where }),
  ]);

  return jsonResponse(response(slots, total));
}

export async function POST(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can create slots");
  }

  const body = await request.json();
  const inputs = body.slots ? body.slots : [body];
  const created = [];

  for (const { branchId, serviceTypeId, date, startTime, endTime } of inputs) {
    if (!branchId || !serviceTypeId || !date || !startTime || !endTime) {
      return errorResponse("Missing: branchId, serviceTypeId, date, startTime, endTime");
    }
    if (user.role === "BRANCH_MANAGER" && branchId !== user.managedBranchId) {
      return forbiddenResponse("can only create slots for your branch");
    }
    if (!(await prisma.branch.findUnique({ where: { id: branchId } }))) {
      return errorResponse(`Branch not found`, 404);
    }
    if (!(await prisma.serviceType.findUnique({ where: { id: serviceTypeId } }))) {
      return errorResponse(`Service type not found`, 404);
    }

    const slot = await prisma.slot.create({
      data: {
        branchId,
        serviceTypeId,
        date: new Date(date),
        startTime: new Date(`1970-01-01T${startTime}:00.000Z`),
        endTime: new Date(`1970-01-01T${endTime}:00.000Z`),
      },
    });

    await createAuditLog({
      action: "SLOT_CREATED",
      actorId: user.id,
      actorRole: user.role,
      targetEntity: "Slot",
      targetEntityId: slot.id,
      branchId,
    });

    created.push(slot);
  }

  return jsonResponse(
    created.length === 1
      ? { message: "Slot created", slot: created[0] }
      : { message: `${created.length} slots created`, slots: created },
    201
  );
}
