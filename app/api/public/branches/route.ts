import { prisma } from "@/lib/prisma";
import { jsonResponse } from "@/lib/utils";
import { paginate, getSearchTerm } from "@/lib/utils";
import { Prisma } from ".prisma/client";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { skip, take, response } = paginate(searchParams);
  const term = getSearchTerm(searchParams);

  const where: Prisma.BranchWhereInput = term
    ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { address: { contains: term, mode: "insensitive" } },
        ],
      }
    : {};

  const [branches, total] = await Promise.all([
    prisma.branch.findMany({
      where,
      skip,
      take,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
      },
    }),
    prisma.branch.count({ where }),
  ]);

  return jsonResponse(response(branches, total));
}
