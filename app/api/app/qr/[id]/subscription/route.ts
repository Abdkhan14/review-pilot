import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isLiveSubscription } from "@/lib/plan";
import { requireOwnedQr } from "@/lib/require-user";
import { resumeSubscription, scheduleCancel, syncSubscription } from "@/lib/stripe";
import { reportError } from "@/lib/telemetry/errors";

const bodySchema = z.object({ cancelAtPeriodEnd: z.boolean() });

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const qr = await requireOwnedQr(req, (await ctx.params).id);
  if (qr instanceof NextResponse) return qr;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const subscriptionId = qr.stripeSubscriptionId;
  if (!subscriptionId || !isLiveSubscription(qr.subscriptionStatus)) {
    return NextResponse.json({ error: "no_subscription" }, { status: 409 });
  }

  try {
    const change = parsed.data.cancelAtPeriodEnd ? scheduleCancel : resumeSubscription;
    await change(subscriptionId);
    // Sync now so the page is right straight away rather than after the webhook.
    await syncSubscription(db, subscriptionId);
  } catch (err) {
    reportError(err, "stripe", "subscription change");
    return NextResponse.json({ error: "stripe_failed" }, { status: 502 });
  }
  return NextResponse.json({ cancelAtPeriodEnd: parsed.data.cancelAtPeriodEnd });
}
