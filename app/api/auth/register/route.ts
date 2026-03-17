import { prisma } from "@/lib/prisma";
import { jsonResponse, errorResponse } from "@/lib/utils";
import { saveCustomerIdImage } from "@/lib/files";
import { createAuditLog } from "@/modules/audit/service";
import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const name = formData.get("name") as string;
    const idImage = formData.get("idImage") as File | null;


    if (!email || !password || !name) {
      return errorResponse("email, password, and name are required");
    }

    if (!idImage || !(idImage instanceof File)) {
      return errorResponse("idImage is required and must be a valid file");
    }


    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return errorResponse("Email already registered", 409);
    }


    let uploadResult;
    try {
      uploadResult = await saveCustomerIdImage(idImage);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "File upload failed";
      return errorResponse(message);
    }


    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: "CUSTOMER",
        idImagePath: uploadResult.filePath,
      },
    });

    await createAuditLog({
      action: "CUSTOMER_REGISTERED",
      actorId: user.id,
      actorRole: "CUSTOMER",
      targetEntity: "User",
      targetEntityId: user.id,
    });

    return jsonResponse(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        message: "Registration successful",
      },
      201
    );
  } catch (error) {
    console.error("Registration error:", error);
    return errorResponse("Internal server error", 500);
  }
}
