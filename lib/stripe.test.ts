import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { execSync } from "child_process";
import { rmSync } from "fs";
import { PrismaClient } from "@prisma/client";

vi.mock("server-only", () => ({}));

const fake = vi.hoisted(() => ({
  customers: { create: vi.fn() },
  checkout: { sessions: { create: vi.fn() } },
  invoices: { list: vi.fn() },
}));
vi.mock("stripe", () => ({
  default: class {
    constructor() {
      return fake;
    }
  },
}));

import { createCheckoutUrl, getOrCreateCustomer, listQrInvoices } from "./stripe";

const DB_PATH = `./prisma/test-stripe-${Date.now()}.db`;
const DB_URL = `file:${DB_PATH}`;
let db: PrismaClient;

beforeAll(() => {
  execSync("npx prisma db push --force-reset --skip-generate", {
    env: { ...process.env, DATABASE_URL: DB_URL },
    stdio: "pipe",
  });
  db = new PrismaClient({ datasources: { db: { url: DB_URL } } });
});

afterAll(async () => {
  await db.$disconnect();
  try {
    rmSync(DB_PATH);
  } catch {}
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.STRIPE_SECRET_KEY = "sk_test_x";
  process.env.STRIPE_PRICE_BASIC = "price_basic";
  process.env.STRIPE_PRICE_ASSISTED = "price_assisted";
  process.env.APP_URL = "https://reviewpilot.app/";
  fake.checkout.sessions.create.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_1" });
});

describe("createCheckoutUrl", () => {
  const target = { customerId: "cus_1", businessId: "biz_1" };

  it("sells Basic as a one-time payment with an invoice tagged with the QR", async () => {
    expect(await createCheckoutUrl("basic", target)).toBe("https://checkout.stripe.com/c/pay/cs_1");
    const metadata = { businessId: "biz_1", plan: "basic" };
    expect(fake.checkout.sessions.create).toHaveBeenCalledWith({
      mode: "payment",
      line_items: [{ price: "price_basic", quantity: 1 }],
      invoice_creation: { enabled: true, invoice_data: { metadata } },
      payment_intent_data: { metadata },
      customer: "cus_1",
      metadata,
      success_url: "https://reviewpilot.app/app/qr/biz_1?checkout=success&plan=basic",
      cancel_url: "https://reviewpilot.app/app/qr/biz_1?checkout=cancelled",
    });
  });

  it("sells Assisted as a subscription tagged with the QR", async () => {
    await createCheckoutUrl("assisted", target);
    expect(fake.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "subscription",
        line_items: [{ price: "price_assisted", quantity: 1 }],
        subscription_data: { metadata: { businessId: "biz_1", plan: "assisted" } },
      }),
    );
  });
});

describe("getOrCreateCustomer", () => {
  const maria = { id: "usr_maria", email: "maria@joespizza.com", name: "Maria Lopez" };

  beforeAll(async () => {
    await db.user.create({ data: maria });
  });

  it("creates the customer once and reuses it afterwards", async () => {
    fake.customers.create.mockResolvedValue({ id: "cus_maria" });
    expect(await getOrCreateCustomer(db, maria)).toBe("cus_maria");
    expect(await getOrCreateCustomer(db, maria)).toBe("cus_maria");
    expect(fake.customers.create).toHaveBeenCalledTimes(1);
    expect(fake.customers.create).toHaveBeenCalledWith(
      { email: maria.email, name: maria.name, metadata: { userId: "usr_maria" } },
      { idempotencyKey: "customer-usr_maria" },
    );
  });
});

describe("listQrInvoices", () => {
  const invoice = (id: string, extra: object) => ({
    id,
    created: 1795000000,
    amount_paid: 500,
    currency: "usd",
    hosted_invoice_url: `https://invoice.stripe.com/${id}`,
    metadata: {},
    parent: null,
    ...extra,
  });

  it("keeps one-time and subscription invoices for this QR only", async () => {
    fake.invoices.list.mockReturnValue([
      invoice("in_sub", {
        parent: { subscription_details: { metadata: { businessId: "biz_1", plan: "assisted" } } },
      }),
      invoice("in_other", { metadata: { businessId: "biz_2", plan: "basic" } }),
      invoice("in_basic", { amount_paid: 2000, metadata: { businessId: "biz_1", plan: "basic" } }),
    ]);

    const invoices = await listQrInvoices("cus_1", "biz_1");

    expect(fake.invoices.list).toHaveBeenCalledWith({ customer: "cus_1", status: "paid", limit: 100 });
    expect(invoices.map((i) => [i.id, i.plan, i.amount])).toEqual([
      ["in_sub", "assisted", 500],
      ["in_basic", "basic", 2000],
    ]);
    expect(invoices[0].receiptUrl).toBe("https://invoice.stripe.com/in_sub");
  });
});
