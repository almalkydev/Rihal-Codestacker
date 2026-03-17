import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse, paginate, getSearchTerm } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";
import { Prisma } from ".prisma/client";


export async function GET(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can list staff");
  }

  const { searchParams } = new URL(request.url);
  const { skip, take, response } = paginate(searchParams);
  const term = getSearchTerm(searchParams);

  let where: Prisma.StaffWhereInput = {};

  if (user.role === "BRANCH_MANAGER") {
    where.branchId = user.managedBranchId!;
  }

  const branchId = searchParams.get("branchId");
  if (branchId && user.role === "ADMIN") {
    where.branchId = branchId;
  }

  if (term) {
    where = {
      ...where,
      user: {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
        ],
      },
    };
  }

  const [staff, total] = await Promise.all([
    prisma.staff.findMany({
      where,
      skip,
      take,
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        branch: { select: { id: true, name: true } },
        serviceLinks: {
          include: {
            serviceType: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.staff.count({ where }),
  ]);

  return jsonResponse(response(staff, total));
}
