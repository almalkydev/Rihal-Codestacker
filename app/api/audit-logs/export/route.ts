import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { errorResponse } from "@/lib/utils";
import { stringify } from "csv-stringify/sync";


export async function GET(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN") {
    return forbiddenResponse("Only admins can export audit logs");
  }

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      branch: { select: { name: true } },
    },
  });

  const csvData = logs.map((log) => ({
    id: log.id,
    action: log.action,
    actorId: log.actorId,
    actorRole: log.actorRole,
    targetEntity: log.targetEntity,
    targetEntityId: log.targetEntityId,
    branchId: log.branchId || "",
    branchName: log.branch?.name || "",
    metadata: log.metadata ? JSON.stringify(log.metadata) : "",
    createdAt: log.createdAt.toISOString(),
  }));

  const csv = stringify(csvData, {
    header: true,
    columns: [
      "id",
      "action",
      "actorId",
      "actorRole",
      "targetEntity",
      "targetEntityId",
      "branchId",
      "branchName",
      "metadata",
      "createdAt",
    ],
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="audit-logs-${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
}
