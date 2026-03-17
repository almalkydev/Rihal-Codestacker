import { prisma } from "@/lib/prisma";
import { jsonResponse, errorResponse, paginate } from "@/lib/utils";
import { NextRequest } from "next/server";
import { Prisma } from ".prisma/client";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ branchId: string }> }
) {
  const { branchId } = await params;

  const branch = await prisma.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    return errorResponse("Branch not found", 404);
  }

  const { searchParams } = new URL(request.url);
  const serviceTypeId = searchParams.get("serviceTypeId");
  const date = searchParams.get("date"); // Format: YYYY-MM-DD like 2026-03-15
  const { skip, take, response } = paginate(searchParams);

  const where: Prisma.SlotWhereInput = {
    branchId,
    isBooked: false,
    deletedAt: null,
    ...(serviceTypeId ? { serviceTypeId } : {}),
    ...(date
      ? { date: new Date(date) }
      : { date: { gte: new Date(new Date().toISOString().split("T")[0]) } }),
  };

  const [slots, total] = await Promise.all([
    prisma.slot.findMany({
      where,
      skip,
      take,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        branchId: true,
        serviceTypeId: true,
        serviceType: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.slot.count({ where }),
  ]);

  return jsonResponse(response(slots, total));
}
