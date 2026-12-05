import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { accessLevel } from "@/lib/route-gate";
import { getSessionUser, type SessionUser } from "@/lib/session";

/** The signed-in admin, or a 401 (signed out) or 403 (not an admin) response to return as-is. */
export async function requireAdminUser(req: NextRequest): Promise<SessionUser | NextResponse> {
  const user = await getSessionUser(req.headers);
  const access = accessLevel(user);
  if (access === "admin") return user!;
  return new NextResponse(null, { status: access === "none" ? 401 : 403 });
}

/**
 * Returns 401 when signed out, 403 when signed in without the admin role,
 * otherwise null (proceed).
 */
export async function requireAdmin(req: NextRequest): Promise<NextResponse | null> {
  const result = await requireAdminUser(req);
  return result instanceof NextResponse ? result : null;
}
