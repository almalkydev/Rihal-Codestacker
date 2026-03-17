import { NextResponse } from "next/server";
import { prisma } from "./prisma";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

export const error = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export function paginate(params: URLSearchParams) {
  const page = Math.max(1, parseInt(params.get("page") || "1"));
  const size = Math.min(100, Math.max(1, parseInt(params.get("size") || "20")));
  const skip = (page - 1) * size;
  return { page, size, skip, take: size, response: (data: unknown[], total: number) => ({ data, total, page, size }) };
}

export const getTerm = (params: URLSearchParams) => params.get("term");

export async function checkBookingLimit(userId: string, max = 3) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const count = await prisma.appointment.count({
    where: {
      customerId: userId,
      status: { notIn: ["CANCELLED"] },
      createdAt: { gte: today, lt: tomorrow },
    },
  });

  return { allowed: count < max, count, limit: max };
}

export async function checkRescheduleLimit(apptId: string, minutesCooldown = 60) {
  const last = await prisma.auditLog.findFirst({
    where: {
      targetEntity: "Appointment",
      targetEntityId: apptId,
      action: "APPOINTMENT_RESCHEDULED",
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  if (!last) return { allowed: true, lastRescheduled: null };

  const end = new Date(last.createdAt);
  end.setMinutes(end.getMinutes() + minutesCooldown);
  return { allowed: new Date() >= end, lastRescheduled: last.createdAt };
}

export const jsonResponse = json;
export const errorResponse = error;
export const getSearchTerm = getTerm;
export const checkBookingRateLimit = checkBookingLimit;
export const checkRescheduleRateLimit = checkRescheduleLimit;
