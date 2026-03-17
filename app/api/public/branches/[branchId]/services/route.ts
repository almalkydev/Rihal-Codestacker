import { prisma } from "@/lib/prisma";
import { jsonResponse, errorResponse, paginate, getSearchTerm } from "@/lib/utils";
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
  const { skip, take, response } = paginate(searchParams);
  const term = getSearchTerm(searchParams);
  const where: Prisma.ServiceTypeWhereInput = {
    branchId,
    ...(term
      ? {
          OR: [
            { name: { contains: term, mode: "insensitive" } },
            { description: { contains: term, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [services, total] = await Promise.all([
    prisma.serviceType.findMany({
      where,
      skip,
      take,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        branchId: true,
      },
    }),
    prisma.serviceType.count({ where }),
  ]);
  return jsonResponse(response(services, total));
}
