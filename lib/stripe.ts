import "server-only";
import Stripe from "stripe";
import type { PrismaClient } from "@prisma/client";
import { isLiveSubscription, isPaidPlan, type PaidPlan } from "@/lib/plan";

/** Pinned so an SDK upgrade can't silently change how Stripe behaves for us. */
const API_VERSION = "2026-11-18.endive";

const PRICE_ENV: Record<PaidPlan, string> = {
  basic: "STRIPE_PRICE_BASIC",
  assisted: "STRIPE_PRICE_ASSISTED",
};

/** Stripe's largest page size, so most customers' invoices come back in one request. */
const INVOICE_PAGE_SIZE = 100;

const DASHBOARD_URL = "https://dashboard.stripe.com";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} env var is not set`);
  return value;
}

function appUrl(): string {
  return requireEnv("APP_URL").replace(/\/$/, "");
}

let client: Stripe | undefined;

/** Created on first use, so code paths that never touch Stripe don't need its key. */
export function stripeClient(): Stripe {
  client ??= new Stripe(requireEnv("STRIPE_SECRET_KEY"), { apiVersion: API_VERSION });
  return client;
}

/** A Stripe Dashboard page such as "customers/cus_123"; test keys open the test-mode Dashboard. */
export function stripeDashboardUrl(path: string): string {
  const mode = process.env.STRIPE_SECRET_KEY?.includes("_test_") ? "test/" : "";
  return `${DASHBOARD_URL}/${mode}${path}`;
}

/** The user's Stripe customer, or null if they've never started a checkout. */
export async function stripeCustomerIdOf(db: PrismaClient, userId: string): Promise<string | null> {
  const { stripeCustomerId } = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });
  return stripeCustomerId;
}

/**
 * The user's Stripe customer, created on their first checkout. The idempotency
 * key and conditional save mean two checkouts at once still share one customer.
 */
export async function getOrCreateCustomer(db: PrismaClient, userId: string): Promise<string> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, name: true, stripeCustomerId: true },
  });
  if (user.stripeCustomerId) return user.stripeCustomerId;

  const customer = await stripeClient().customers.create(
    { email: user.email, name: user.name, metadata: { userId } },
    { idempotencyKey: `customer-${userId}` },
  );
  await db.user.updateMany({ where: { id: userId, stripeCustomerId: null }, data: { stripeCustomerId: customer.id } });
  return (await stripeCustomerIdOf(db, userId)) ?? customer.id;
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
  const qrPage = `${appUrl()}/app/qr/${businessId}`;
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

/** Checkout for an owner's QR, creating their Stripe customer first if needed. */
export async function checkoutForQr(
  db: PrismaClient,
  qr: { id: string; ownerId: string | null },
  plan: PaidPlan,
): Promise<string> {
  if (!qr.ownerId) throw new Error(`QR ${qr.id} has no owner to bill`);
  const customerId = await getOrCreateCustomer(db, qr.ownerId);
  return createCheckoutUrl(plan, { customerId, businessId: qr.id });
}

/**
 * Flexible billing, the default for subscriptions from our Checkout, only accepts
 * cancel_at; older classic subscriptions only accept cancel_at_period_end.
 */
async function isFlexibleBilling(subscriptionId: string): Promise<boolean> {
  const subscription = await stripeClient().subscriptions.retrieve(subscriptionId);
  return subscription.billing_mode.type === "flexible";
}

/** Ends Assisted when the paid period runs out. */
export async function scheduleCancel(subscriptionId: string): Promise<void> {
  const params: Stripe.SubscriptionUpdateParams = (await isFlexibleBilling(subscriptionId))
    ? { cancel_at: "min_period_end" }
    : { cancel_at_period_end: true };
  await stripeClient().subscriptions.update(subscriptionId, params);
}

/** Undoes a scheduled cancel, so Assisted renews as normal. */
export async function resumeSubscription(subscriptionId: string): Promise<void> {
  const params: Stripe.SubscriptionUpdateParams = (await isFlexibleBilling(subscriptionId))
    ? { cancel_at: "" }
    : { cancel_at_period_end: false };
  await stripeClient().subscriptions.update(subscriptionId, params);
}

/** Ends a subscription today, with no refund. One Stripe no longer has counts as already ended. */
export async function cancelSubscriptionNow(subscriptionId: string): Promise<void> {
  try {
    await stripeClient().subscriptions.cancel(subscriptionId);
  } catch (err) {
    if (err instanceof Stripe.errors.StripeInvalidRequestError && err.code === "resource_missing") return;
    throw err;
  }
}

/** Stripe's hosted page where the owner changes their card; it links back to `returnPath`. */
export async function createPortalUrl(customerId: string, returnPath: string): Promise<string> {
  const session = await stripeClient().billingPortal.sessions.create({
    customer: customerId,
    return_url: `${appUrl()}${returnPath}`,
  });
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
