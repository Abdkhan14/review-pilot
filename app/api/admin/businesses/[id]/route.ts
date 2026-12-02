import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { findById, update } from "@/lib/business-repo";
import { db } from "@/lib/db";
import { deleteQr } from "@/lib/delete-account";
import { ownershipMismatch, parseUpdateBusinessInput } from "@/lib/update-business-input";
import { requireAdmin } from "@/lib/require-admin";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const { id } = await ctx.params;

  const body = await req.json().catch(() => null);
  const parsed = parseUpdateBusinessInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const existing = await findById(db, id);
  if (!existing) return new NextResponse(null, { status: 404 });

  const mismatch = ownershipMismatch(existing, parsed.input);
  if (mismatch) return NextResponse.json({ error: mismatch }, { status: 400 });
  if (parsed.input.restartTrial && !existing.trialStartedAt) {
    return NextResponse.json({ error: "no_trial" }, { status: 409 });
  }

  const updated = await update(db, id, parsed.input);
  return NextResponse.json({ slug: updated.slug, tier: updated.tier });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const { id } = await ctx.params;

  const existing = await findById(db, id);
  if (!existing) return new NextResponse(null, { status: 404 });

  await deleteQr(db, existing);
  return new NextResponse(null, { status: 204 });
}
