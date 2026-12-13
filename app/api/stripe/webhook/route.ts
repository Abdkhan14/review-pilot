import "server-only";
import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { constructWebhookEvent, markBasicPaid, syncSubscription } from "@/lib/stripe";
import * as Sentry from "@sentry/nextjs";
import { bindStripeEvent } from "@/lib/telemetry/context";

async function handleCheckoutCompleted(session: Stripe.Checkout.Session, paidAt: Date) {
  const businessId = session.metadata?.businessId;
  if (!businessId || session.payment_status !== "paid") return;

  if (session.mode === "payment") {
    await markBasicPaid(db, businessId, paidAt);
  } else if (session.mode === "subscription" && typeof session.subscription === "string") {
    await syncSubscription(db, session.subscription);
  }
}

export async function POST(req: NextRequest) {
  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(await req.text(), req.headers.get("stripe-signature"));
  } catch {
    // A wrong STRIPE_WEBHOOK_SECRET rejects every event, so make it visible.
    Sentry.logger.warn("Stripe webhook signature rejected");
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }
  bindStripeEvent(event);

  switch (event.type) {
    case "checkout.session.completed":
      await handleCheckoutCompleted(event.data.object, new Date(event.created * 1000));
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(db, event.data.object.id);
      break;
  }

  return NextResponse.json({ received: true });
}
