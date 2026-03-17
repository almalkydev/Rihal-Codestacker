import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse } from "@/lib/utils";


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can view customer details");
  }

  const { id } = await params;

  const customer = await prisma.user.findUnique({
    where: { id, role: "CUSTOMER" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      idImagePath: true,
      createdAt: true,
      appointments: {
        select: {
          id: true,
          status: true,
          branch: { select: { name: true } },
          serviceType: { select: { name: true } },
          slot: { select: { date: true, startTime: true, endTime: true } },
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!customer) {
    return errorResponse("Customer not found", 404);
  }

  return jsonResponse(customer);
}
