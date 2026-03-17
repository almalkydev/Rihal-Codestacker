import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse } from "@/lib/utils";
import { createAuditLog } from "@/modules/audit/service";


export async function GET(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN") {
    return forbiddenResponse("Only admins can view retention settings");
  }

  const config = await prisma.systemConfig.findUnique({
    where: { key: "retention_days" },
  });

  return jsonResponse({
    retentionDays: config ? parseInt(config.value, 10) : 30,
  });
}

export async function PATCH(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  if (user.role !== "ADMIN") {
    return forbiddenResponse("Only admins can configure retention period");
  }

  const body = await request.json();
  const { retentionDays } = body;

  if (typeof retentionDays !== "number" || retentionDays < 1) {
    return errorResponse("retentionDays must be a positive number");
  }
  await prisma.systemConfig.upsert({
    where: { key: "retention_days" },
    update: { value: String(retentionDays) },
    create: { key: "retention_days", value: String(retentionDays) },
  });
  await createAuditLog({
    action: "RETENTION_UPDATED",
    actorId: user.id,
    actorRole: user.role,
    targetEntity: "SystemConfig",
    targetEntityId: "retention_days",
    metadata: { retentionDays },
  });

  return jsonResponse({ message: "Retention period updated", retentionDays });
}
