import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { deleteAccount } from "@/lib/delete-account";
import { requireUser } from "@/lib/require-user";
import { reportError } from "@/lib/telemetry/errors";

export async function DELETE(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;

  // Sign out first so the browser's session cookie is cleared even though the session row goes with the user.
  await auth.api.signOut({ headers: req.headers });
  try {
    await deleteAccount(db, user.id);
  } catch (err) {
    reportError(err, "stripe", "account delete");
    return NextResponse.json({ error: "stripe_failed" }, { status: 502 });
  }
  return new NextResponse(null, { status: 204 });
}
