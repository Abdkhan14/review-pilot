import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hasPaidFor } from "@/lib/plan";
import { requireOwnedQr } from "@/lib/require-user";
import { checkoutForQr } from "@/lib/stripe";
import { reportError } from "@/lib/telemetry/errors";

const bodySchema = z.object({ plan: z.enum(["basic", "assisted"]) });

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const qr = await requireOwnedQr(req, (await ctx.params).id);
  if (qr instanceof NextResponse) return qr;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const { plan } = parsed.data;

  if (hasPaidFor(qr, plan)) {
    return NextResponse.json({ error: "already_paid" }, { status: 409 });
  }

  try {
    return NextResponse.json({ checkoutUrl: await checkoutForQr(db, qr, plan) });
  } catch (err) {
    reportError(err, "stripe", "checkout");
    return NextResponse.json({ error: "checkout_failed" }, { status: 502 });
  }
}
