import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/require-admin";
import { LIMIT_KEYS, listSettings, saveSettings } from "@/lib/settings";

/** Known keys only; a number sets the limit and null resets it to the code default. */
const changesSchema = z
  .partialRecord(z.enum(LIMIT_KEYS), z.int().min(0).nullable())
  .refine((changes) => Object.keys(changes).length > 0, { message: "nothing to update" });

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  return NextResponse.json(await listSettings(db));
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const parsed = changesSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  await saveSettings(db, parsed.data);
  return NextResponse.json(await listSettings(db));
}
