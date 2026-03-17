import { prisma } from "@/lib/prisma";
import { jsonResponse, errorResponse } from "@/lib/utils";
import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Basic ")) {
      return new Response(
        JSON.stringify({ error: "Basic Authentication required" }),
        {
          status: 401,
          headers: {
            "WWW-Authenticate": `Basic realm="${process.env.BASIC_AUTH_REALM || "FlowCare"}"`,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const base64 = authHeader.slice(6);
    let decoded: string;
    try {
      decoded = atob(base64);
    } catch {
      return errorResponse("Invalid credentials format", 401);
    }

    const [email, password] = decoded.split(":");
    if (!email || !password) {
      return errorResponse("Email and password are required", 401);
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { staff: true },
    });

    if (!user) {
      return errorResponse("Invalid email or password", 401);
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return errorResponse("Invalid email or password", 401);
    }

    return jsonResponse({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      managedBranchId: user.managedBranchId,
      staffId: user.staff?.id ?? null,
      message: "Login successful",
    });
  } catch (error) {
    console.error("Login error:", error);
    return errorResponse("Internal server error", 500);
  }
}
