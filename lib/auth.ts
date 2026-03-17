import { NextRequest } from "next/server";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "BRANCH_MANAGER" | "STAFF" | "CUSTOMER";
  managedBranchId?: string | null;
  staffId?: string | null;
  staffBranchId?: string | null;
}

export async function authenticate(req: NextRequest): Promise<AuthUser | null> {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Basic ")) return null;

  let decoded: string;
  try {
    decoded = atob(auth.slice(6));
  } catch {
    return null;
  }

  const [email, password] = decoded.split(":");
  if (!email || !password) return null;

  const user = await prisma.user.findUnique({
    where: { email },
    include: { staff: true },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    managedBranchId: user.managedBranchId,
    staffId: user.staff?.id ?? null,
    staffBranchId: user.staff?.branchId ?? null,
  };
}

export const unauthorizedResponse = () =>
  new Response(JSON.stringify({ error: "Authentication required" }), {
    status: 401,
    headers: {
      "WWW-Authenticate": `Basic realm="${process.env.BASIC_AUTH_REALM || "FlowCare"}"`,
      "Content-Type": "application/json",
    },
  });

export const forbiddenResponse = (msg = "Access denied") =>
  new Response(JSON.stringify({ error: msg }), {
    status: 403,
    headers: { "Content-Type": "application/json" },
  });
