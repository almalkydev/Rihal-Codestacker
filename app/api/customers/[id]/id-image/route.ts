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

  if (user.role !== "ADMIN") {
    return forbiddenResponse("Only admins can retrieve customer ID images");
  }

  const { id } = await params;
  const customer = await prisma.user.findUnique({
    where: { id, role: "CUSTOMER" },
    select: { idImagePath: true },
  });

  if (!customer) {
    return errorResponse("Customer not found", 404);
  }

  if (!customer.idImagePath) {
    return errorResponse("No ID image found for this customer", 404);
  }

  const file = getFile(customer.idImagePath);
  if (!file) {
    return errorResponse("ID image file not found on disk", 404);
  }

  return new Response(file.buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `inline; filename="${customer.idImagePath.split("/").pop()}"`,
    },
  });
}
