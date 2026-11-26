import "server-only";
import Stripe from "stripe";
import type { PrismaClient, User } from "@prisma/client";
import { isLiveSubscription } from "@/lib/plan";

/** Pinned so an SDK upgrade can't silently change how Stripe behaves for us. */
const API_VERSION = "2026-11-18.endive";

export type PaidPlan = "basic" | "assisted";

const PRICE_ENV: Record<PaidPlan, string> = {
  basic: "STRIPE_PRICE_BASIC",
  assisted: "STRIPE_PRICE_ASSISTED",
};

/** Stripe's largest page size, so most customers' invoices come back in one request. */
const INVOICE_PAGE_SIZE = 100;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} env var is not set`);
  return value;
}

let client: Stripe | undefined;

/** Created on first use, so code paths that never touch Stripe don't need its key. */
export function stripeClient(): Stripe {
  client ??= new Stripe(requireEnv("STRIPE_SECRET_KEY"), { apiVersion: API_VERSION });
  return client;
}

/**
 * The user's Stripe customer, created on their first checkout. The idempotency
 * key and conditional save mean two checkouts at once still share one customer.
 */
export async function getOrCreateCustomer(
  db: PrismaClient,
  user: Pick<User, "id" | "email" | "name">,
): Promise<string> {
  const saved = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeCustomerId: true } });
  if (saved.stripeCustomerId) return saved.stripeCustomerId;

  const customer = await stripeClient().customers.create(
    { email: user.email, name: user.name, metadata: { userId: user.id } },
    { idempotencyKey: `customer-${user.id}` },
  );
  await db.user.updateMany({
    where: { id: user.id, stripeCustomerId: null },
    data: { stripeCustomerId: customer.id },
  });
  const { stripeCustomerId } = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { stripeCustomerId: true },
  });
  return stripeCustomerId ?? customer.id;
}

type QrMetadata = { businessId: string; plan: PaidPlan };

/** Mode-specific checkout params. Every payment carries the QR's metadata so billing history can find it. */
function planParams(plan: PaidPlan, metadata: QrMetadata): Stripe.Checkout.SessionCreateParams {
  const lineItems = [{ price: requireEnv(PRICE_ENV[plan]), quantity: 1 }];
  if (plan === "basic") {
    return {
      mode: "payment",
      line_items: lineItems,
      invoice_creation: { enabled: true, invoice_data: { metadata } },
      payment_intent_data: { metadata },
    };
  }
  return { mode: "subscription", line_items: lineItems, subscription_data: { metadata } };
}

/** A Stripe Checkout page for buying `plan` on one QR; Stripe sends the owner back to that QR's page. */
export async function createCheckoutUrl(
  plan: PaidPlan,
  { customerId, businessId }: { customerId: string; businessId: string },
): Promise<string> {
  const qrPage = `${requireEnv("APP_URL").replace(/\/$/, "")}/app/qr/${businessId}`;
  const metadata: QrMetadata = { businessId, plan };
  const session = await stripeClient().checkout.sessions.create({
    ...planParams(plan, metadata),
    customer: customerId,
    metadata,
    success_url: `${qrPage}?checkout=success&plan=${plan}`,
    cancel_url: `${qrPage}?checkout=cancelled`,
  });
  if (!session.url) throw new Error("Stripe returned a checkout session without a URL");
  return session.url;
}

export type QrInvoice = {
  id: string;
  date: Date;
  plan: PaidPlan | null;
  /** In the currency's smallest unit, e.g. cents. */
  amount: number;
  currency: string;
  receiptUrl: string | null;
};

/** One-time invoices carry the QR's metadata themselves; subscription invoices carry the subscription's. */
function invoiceMetadata(invoice: Stripe.Invoice): Stripe.Metadata {
  return { ...invoice.metadata, ...invoice.parent?.subscription_details?.metadata };
}

function isPaidPlan(value: string | undefined): value is PaidPlan {
  return value === "basic" || value === "assisted";
}

/**
 * Paid invoices for one QR, newest first. Stripe can't filter invoices by
 * metadata, so this lists the customer's paid invoices and keeps this QR's.
 */
export async function listQrInvoices(customerId: string, businessId: string): Promise<QrInvoice[]> {
  const invoices: QrInvoice[] = [];
  const pages = stripeClient().invoices.list({ customer: customerId, status: "paid", limit: INVOICE_PAGE_SIZE });
  for await (const invoice of pages) {
    const metadata = invoiceMetadata(invoice);
    if (metadata.businessId !== businessId) continue;
    invoices.push({
      id: invoice.id,
      date: new Date(invoice.created * 1000),
      plan: isPaidPlan(metadata.plan) ? metadata.plan : null,
      amount: invoice.amount_paid,
      currency: invoice.currency,
      receiptUrl: invoice.hosted_invoice_url ?? null,
    });
  }
  return invoices;
}

/** Verifies a webhook call really came from Stripe; throws when the signature doesn't match. */
export function constructWebhookEvent(rawBody: string, signature: string | null): Stripe.Event {
  return stripeClient().webhooks.constructEvent(rawBody, signature ?? "", requireEnv("STRIPE_WEBHOOK_SECRET"));
}

/** Records the one-time Basic payment. Only the first payment date is kept, so repeats change nothing. */
export async function markBasicPaid(db: PrismaClient, businessId: string, paidAt: Date): Promise<void> {
  await db.business.updateMany({ where: { id: businessId, basicPaidAt: null }, data: { basicPaidAt: paidAt } });
}

/**
 * Copies a subscription's current state from Stripe onto its QR; reading it fresh makes
 * repeated or out-of-order webhooks harmless. An ended subscription never overwrites a different one.
 */
export async function syncSubscription(db: PrismaClient, subscriptionId: string): Promise<void> {
  const subscription = await stripeClient().subscriptions.retrieve(subscriptionId);
  const businessId = subscription.metadata.businessId;
  if (!businessId) return;

  const replacesOtherSubscriptions = isLiveSubscription(subscription.status);
  await db.business.updateMany({
    where: {
      id: businessId,
      ...(replacesOtherSubscriptions
        ? {}
        : { OR: [{ stripeSubscriptionId: null }, { stripeSubscriptionId: subscription.id }] }),
    },
    data: {
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      currentPeriodEnd: new Date(subscription.items.data[0].current_period_end * 1000),
      cancelAtPeriodEnd: subscription.cancel_at !== null,
    },
  });
}
