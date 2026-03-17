import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { jsonResponse, errorResponse } from "@/lib/utils";
import { getFile } from "@/lib/files";


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await authenticate(request);
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      branch: { select: { id: true, name: true } },
      serviceType: { select: { id: true, name: true } },
      slot: { select: { id: true, date: true, startTime: true, endTime: true } },
      customer: { select: { id: true, name: true, email: true } },
      staff: {
        select: {
          id: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!appointment) {
    return errorResponse("Appointment not found", 404);
  }


  if (user.role === "CUSTOMER" && appointment.customerId !== user.id) {
    return forbiddenResponse("You can only view your own appointments");
  }
  if (user.role === "STAFF" && appointment.staffId !== user.staffId) {
    return forbiddenResponse("You can only view appointments assigned to you");
  }
  if (
    user.role === "BRANCH_MANAGER" &&
    appointment.branchId !== user.managedBranchId
  ) {
    return forbiddenResponse("You can only view appointments in your branch");
  }

  return jsonResponse(appointment);
}
