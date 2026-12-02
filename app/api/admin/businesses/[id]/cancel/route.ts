import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { findById } from "@/lib/business-repo";
import { db } from "@/lib/db";
import { isLiveSubscription } from "@/lib/plan";
import { requireAdmin } from "@/lib/require-admin";
import { cancelSubscriptionNow, syncSubscription } from "@/lib/stripe";

/** Ends the QR's subscription today, with no refund, and records it without waiting for the webhook. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const qr = await findById(db, (await ctx.params).id);
  if (!qr) return new NextResponse(null, { status: 404 });
  if (!qr.stripeSubscriptionId || !isLiveSubscription(qr.subscriptionStatus)) {
    return NextResponse.json({ error: "no_live_subscription" }, { status: 409 });
  }

  await cancelSubscriptionNow(qr.stripeSubscriptionId);
  await syncSubscription(db, qr.stripeSubscriptionId);
  return new NextResponse(null, { status: 204 });
}
