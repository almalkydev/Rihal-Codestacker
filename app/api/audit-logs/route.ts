import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, paginate, getSearchTerm } from "@/lib/utils";
import { Prisma } from ".prisma/client";


export async function GET(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can view audit logs");
  }

  const { searchParams } = new URL(request.url);
  const { skip, take, response } = paginate(searchParams);
  const term = getSearchTerm(searchParams);
  const action = searchParams.get("action");
  const branchId = searchParams.get("branchId");

  let where: Prisma.AuditLogWhereInput = {};

  if (user.role === "BRANCH_MANAGER") {
    where.branchId = user.managedBranchId!;
  }

  if (branchId && user.role === "ADMIN") {
    where.branchId = branchId;
  }

  if (action) {
    where.action = action as Prisma.EnumAuditActionFilter;
  }

  if (term) {
    where = {
      ...where,
      OR: [
        { targetEntity: { contains: term, mode: "insensitive" } },
        { targetEntityId: { contains: term, mode: "insensitive" } },
        { actorId: { contains: term, mode: "insensitive" } },
      ],
    };
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        branch: { select: { id: true, name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return jsonResponse(response(logs, total));
}
