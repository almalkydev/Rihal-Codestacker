import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse, paginate, getSearchTerm, checkBookingRateLimit } from "@/lib/utils";
import { saveAppointmentAttachment } from "@/lib/files";
import { createAuditLog } from "@/modules/audit/service";
import { Prisma } from ".prisma/client";

export async function GET(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const { skip, take, response } = paginate(searchParams);
  const term = getSearchTerm(searchParams);
  const status = searchParams.get("status");
  const branchId = searchParams.get("branchId");

  let where: Prisma.AppointmentWhereInput = {};
  if (user.role === "CUSTOMER") where.customerId = user.id;
  else if (user.role === "STAFF") where.staffId = user.staffId!;
  else if (user.role === "BRANCH_MANAGER") where.branchId = user.managedBranchId!;

  if (branchId && (user.role === "ADMIN" || user.role === "BRANCH_MANAGER")) {
    where.branchId = branchId;
  }
  if (status) where.status = status as Prisma.EnumAppointmentStatusFilter;
  if (term) {
    where = {
      ...where,
      OR: [
        { customer: { name: { contains: term, mode: "insensitive" } } },
        { customer: { email: { contains: term, mode: "insensitive" } } },
        { serviceType: { name: { contains: term, mode: "insensitive" } } },
        { branch: { name: { contains: term, mode: "insensitive" } } },
      ],
    };
  }

  const [appts, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        branch: { select: { id: true, name: true } },
        serviceType: { select: { id: true, name: true } },
        slot: { select: { id: true, date: true, startTime: true, endTime: true } },
        customer: { select: { id: true, name: true, email: true } },
        staff: { select: { id: true, user: { select: { name: true, email: true } } } },
      },
    }),
    prisma.appointment.count({ where }),
  ]);

  return jsonResponse(response(appts, total));
}

export async function POST(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "CUSTOMER" && user.role !== "ADMIN") {
    return forbiddenResponse("Only customers can book appointments");
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let slotId: string;
    let notes: string | null = null;
    let attachment: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const data = await request.formData();
      slotId = data.get("slotId") as string;
      notes = (data.get("notes") as string) || null;
      const file = data.get("attachment");
      if (file instanceof File && file.size > 0) attachment = file;
    } else {
      const body = await request.json();
      slotId = body.slotId;
      notes = body.notes || null;
    }

    if (!slotId) return errorResponse("slotId is required");

    if (user.role === "CUSTOMER") {
      const limit = await checkBookingRateLimit(user.id);
      if (!limit.allowed) {
        return errorResponse(
          `Booking limit: ${limit.limit}/day. Current: ${limit.count}`,
          429
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const slot = await tx.slot.findUnique({ where: { id: slotId } });
      if (!slot) throw new Error("Slot not found");
      if (slot.deletedAt) throw new Error("Slot has been deleted");
      if (slot.isBooked) throw new Error("Slot is already booked");

      await tx.slot.update({ where: { id: slotId }, data: { isBooked: true } });

      let attachPath: string | null = null;
      let attachType: string | null = null;
      if (attachment) {
        const uploaded = await saveAppointmentAttachment(attachment);
        attachPath = uploaded.filePath;
        attachType = uploaded.mimeType;
      }

      const staff = await tx.staffServiceType.findFirst({
        where: { serviceTypeId: slot.serviceTypeId },
        include: { staff: true },
      });

      return tx.appointment.create({
        data: {
          customerId: user.id,
          branchId: slot.branchId,
          serviceTypeId: slot.serviceTypeId,
          slotId: slot.id,
          staffId: staff?.staffId ?? null,
          notes,
          attachmentPath: attachPath,
          attachmentType: attachType,
        },
        include: {
          branch: { select: { id: true, name: true } },
          serviceType: { select: { id: true, name: true } },
          slot: { select: { id: true, date: true, startTime: true, endTime: true } },
        },
      });
    });

    await createAuditLog({
      action: "APPOINTMENT_CREATED",
      actorId: user.id,
      actorRole: user.role,
      targetEntity: "Appointment",
      targetEntityId: result.id,
      branchId: result.branchId,
      metadata: { slotId },
    });

    return jsonResponse(result, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Booking failed";
    if (msg.includes("not found") || msg.includes("deleted") || msg.includes("already booked")) {
      return errorResponse(msg, 409);
    }
    console.error("Booking error:", err);
    return errorResponse(msg, 500);
  }
}
