import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate, unauthorizedResponse, forbiddenResponse } from "@/lib/auth";
import { errorResponse } from "@/lib/utils";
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
  });

  if (!appointment) {
    return errorResponse("Appointment not found", 404);
  }


  if (user.role === "CUSTOMER" && appointment.customerId !== user.id) {
    return forbiddenResponse("You can only access your own appointment attachments");
  }
  if (user.role === "STAFF" && appointment.staffId !== user.staffId) {
    return forbiddenResponse("You can only access attachments for your assigned appointments");
  }
  if (
    user.role === "BRANCH_MANAGER" &&
    appointment.branchId !== user.managedBranchId
  ) {
    return forbiddenResponse("You can only access attachments in your branch");
  }
  if (!appointment.attachmentPath) {
    return errorResponse("No attachment found for this appointment", 404);
  }
  const file = getFile(appointment.attachmentPath);
  if (!file) {
    return errorResponse("Attachment file not found on disk", 404);
  }
  return new Response(file.buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `inline; filename="${appointment.attachmentPath.split("/").pop()}"`,
    },
  });
}
