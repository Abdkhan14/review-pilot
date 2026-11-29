import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ createPortalUrl: vi.fn(), stripeCustomerIdOf: vi.fn() }));

import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { createPortalUrl, stripeCustomerIdOf } from "@/lib/stripe";
import { POST } from "./route";

const open = (returnPath?: string) =>
  POST(
    new NextRequest("http://localhost/api/app/billing/portal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ returnPath }),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSessionUser).mockResolvedValue({ id: "usr_maria", name: "M", email: "m@x.com", role: "user" });
  vi.mocked(stripeCustomerIdOf).mockResolvedValue("cus_maria");
  vi.mocked(createPortalUrl).mockResolvedValue("https://billing.stripe.com/p/session/1");
});

describe("POST /api/app/billing/portal", () => {
  it("opens the portal and returns to a page on this site", async () => {
    expect(await (await open("/app/qr/biz_1")).json()).toEqual({ url: "https://billing.stripe.com/p/session/1" });
    expect(createPortalUrl).toHaveBeenCalledWith("cus_maria", "/app/qr/biz_1");
  });

  it("never returns to another site", async () => {
    await open("https://evil.example");
    expect(createPortalUrl).toHaveBeenCalledWith("cus_maria", "/app");
  });

  it("returns 409 for someone who has never paid", async () => {
    vi.mocked(stripeCustomerIdOf).mockResolvedValue(null);
    expect((await open()).status).toBe(409);
    expect(createPortalUrl).not.toHaveBeenCalled();
  });
});
