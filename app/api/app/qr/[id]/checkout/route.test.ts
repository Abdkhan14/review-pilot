import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/business-repo", () => ({ findOwned: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ checkoutForQr: vi.fn() }));

import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { findOwned } from "@/lib/business-repo";
import { checkoutForQr } from "@/lib/stripe";
import { POST } from "./route";

const mockFindOwned = vi.mocked(findOwned);
const mockCheckout = vi.mocked(checkoutForQr);
const QR = { id: "biz_1", ownerId: "usr_maria", basicPaidAt: null, subscriptionStatus: null };

const checkout = (plan: string) =>
  POST(
    new NextRequest("http://localhost/api/app/qr/biz_1/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan }),
    }),
    { params: Promise.resolve({ id: "biz_1" }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSessionUser).mockResolvedValue({ id: "usr_maria", name: "M", email: "m@x.com", role: "user" });
  mockFindOwned.mockResolvedValue(QR as never);
});

describe("POST /api/app/qr/[id]/checkout", () => {
  it("returns a checkout for the owner's QR", async () => {
    mockCheckout.mockResolvedValue("https://checkout.stripe.com/c/pay/cs_1");
    const res = await checkout("assisted");
    expect(await res.json()).toEqual({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_1" });
    expect(mockCheckout).toHaveBeenCalledWith({}, QR, "assisted");
  });

  it.each([
    ["basic", { basicPaidAt: new Date() }],
    ["assisted", { subscriptionStatus: "active" }],
  ])("refuses to sell %s twice", async (plan, paid) => {
    mockFindOwned.mockResolvedValue({ ...QR, ...paid } as never);
    const res = await checkout(plan);
    expect(res.status).toBe(409);
    expect(mockCheckout).not.toHaveBeenCalled();
  });

  it("returns 502 when Stripe fails", async () => {
    mockCheckout.mockRejectedValue(new Error("Stripe down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await checkout("basic")).status).toBe(502);
  });

  it("returns 404 for someone else's QR", async () => {
    mockFindOwned.mockResolvedValue(null);
    expect((await checkout("basic")).status).toBe(404);
  });
});
