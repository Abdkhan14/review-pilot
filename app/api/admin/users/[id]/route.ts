import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { deleteAccount } from "@/lib/delete-account";
import { requireAdminUser } from "@/lib/require-admin";

/** Deletes the user and every QR they own, cancelling their subscriptions first. */
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminUser(req);
  if (admin instanceof NextResponse) return admin;

  const { id } = await ctx.params;
  if (id === admin.id) return NextResponse.json({ error: "cannot_delete_self" }, { status: 400 });

  const user = await db.user.findUnique({ where: { id }, select: { id: true } });
  if (!user) return new NextResponse(null, { status: 404 });

  await deleteAccount(db, id);
  return new NextResponse(null, { status: 204 });
}
