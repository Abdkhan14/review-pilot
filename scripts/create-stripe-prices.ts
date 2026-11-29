// Creates the Basic and Assisted prices in STRIPE_SECRET_KEY's mode and prints their env lines.
// Run with `npm run stripe:prices`; prices are found by lookup key, so re-running creates nothing new.
import type Stripe from "stripe";
import { stripeClient } from "@/lib/stripe";

const CURRENCY = "usd";

const PRICES: Array<{ env: string; lookupKey: string; name: string; cents: number; recurring?: Stripe.PriceCreateParams.Recurring }> = [
  { env: "STRIPE_PRICE_BASIC", lookupKey: "basic_lifetime", name: "Review Pilot Basic", cents: 2000 },
  {
    env: "STRIPE_PRICE_ASSISTED",
    lookupKey: "assisted_monthly",
    name: "Review Pilot Assisted",
    cents: 500,
    recurring: { interval: "month" },
  },
];

const stripe = stripeClient();

for (const { env, lookupKey, name, cents, recurring } of PRICES) {
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  const price =
    existing.data[0] ??
    (await stripe.prices.create({
      currency: CURRENCY,
      unit_amount: cents,
      recurring,
      lookup_key: lookupKey,
      product_data: { name },
    }));
  console.log(`${env}=${price.id}`);
}
