import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stripe", () => ({
  constructWebhookEvent: vi.fn(),
  markBasicPaid: vi.fn(),
  syncSubscription: vi.fn(),
}));

import { NextRequest } from "next/server";
import { constructWebhookEvent, markBasicPaid, syncSubscription } from "@/lib/stripe";
import { POST } from "./route";

const mockConstruct = vi.mocked(constructWebhookEvent);
const CREATED = 1795000000;

function deliver(event: object) {
  mockConstruct.mockReturnValue({ created: CREATED, ...event } as never);
  return POST(
    new NextRequest("http://localhost/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=abc" },
      body: '{"raw":true}',
    }),
  );
}

function checkoutCompleted(session: object) {
  return {
    type: "checkout.session.completed",
    data: { object: { payment_status: "paid", metadata: { businessId: "biz_1" }, ...session } },
  };
}

beforeEach(() => vi.clearAllMocks());

describe("POST /api/stripe/webhook", () => {
  it("rejects a call Stripe didn't sign", async () => {
    mockConstruct.mockImplementation(() => {
      throw new Error("No signatures found");
    });
    const res = await POST(new NextRequest("http://localhost/api/stripe/webhook", { method: "POST", body: "{}" }));
    expect(res.status).toBe(400);
    expect(markBasicPaid).not.toHaveBeenCalled();
  });

  it("verifies the exact raw body and signature header", async () => {
    await deliver({ type: "invoice.paid", data: { object: {} } });
    expect(mockConstruct).toHaveBeenCalledWith('{"raw":true}', "t=1,v1=abc");
  });

  it("records a paid Basic checkout", async () => {
    expect((await deliver(checkoutCompleted({ mode: "payment" }))).status).toBe(200);
    expect(markBasicPaid).toHaveBeenCalledWith({}, "biz_1", new Date(CREATED * 1000));
  });

  it("syncs the subscription from a paid Assisted checkout", async () => {
    await deliver(checkoutCompleted({ mode: "subscription", subscription: "sub_AAA" }));
    expect(syncSubscription).toHaveBeenCalledWith({}, "sub_AAA");
  });

  it("ignores an unpaid checkout", async () => {
    await deliver(checkoutCompleted({ mode: "payment", payment_status: "unpaid" }));
    expect(markBasicPaid).not.toHaveBeenCalled();
  });

  it.each(["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"])(
    "syncs on %s",
    async (type) => {
      await deliver({ type, data: { object: { id: "sub_AAA" } } });
      expect(syncSubscription).toHaveBeenCalledWith({}, "sub_AAA");
    },
  );

  it("acknowledges events it doesn't handle", async () => {
    const res = await deliver({ type: "invoice.paid", data: { object: {} } });
    expect(res.status).toBe(200);
    expect(syncSubscription).not.toHaveBeenCalled();
  });
});
