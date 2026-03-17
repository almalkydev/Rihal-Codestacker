import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, paginate, getSearchTerm } from "@/lib/utils";
import { Prisma } from ".prisma/client";

export async function GET(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN" && user.role !== "BRANCH_MANAGER") {
    return forbiddenResponse("Only admins and managers can list customers");
  }

  const { searchParams } = new URL(request.url);
  const { skip, take, response } = paginate(searchParams);
  const term = getSearchTerm(searchParams);

  const where: Prisma.UserWhereInput = {
    role: "CUSTOMER",
    ...(term && {
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ],
    }),
  };

  const [customers, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: { name: "asc" },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    }),
    prisma.user.count({ where }),
  ]);

  return jsonResponse(response(customers, total));
}
