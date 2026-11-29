import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/business-repo", () => ({ findOwned: vi.fn() }));
vi.mock("@/lib/stripe", () => ({
  scheduleCancel: vi.fn(),
  resumeSubscription: vi.fn(),
  syncSubscription: vi.fn(),
}));

import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { findOwned } from "@/lib/business-repo";
import { resumeSubscription, scheduleCancel, syncSubscription } from "@/lib/stripe";
import { POST } from "./route";

const mockFindOwned = vi.mocked(findOwned);
const ASSISTED_QR = { id: "biz_1", stripeSubscriptionId: "sub_AAA", subscriptionStatus: "active" };

const change = (cancelAtPeriodEnd: boolean) =>
  POST(
    new NextRequest("http://localhost/api/app/qr/biz_1/subscription", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cancelAtPeriodEnd }),
    }),
    { params: Promise.resolve({ id: "biz_1" }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSessionUser).mockResolvedValue({ id: "usr_maria", name: "M", email: "m@x.com", role: "user" });
  mockFindOwned.mockResolvedValue(ASSISTED_QR as never);
});

describe("POST /api/app/qr/[id]/subscription", () => {
  it("schedules the cancel, then syncs so the page is right straight away", async () => {
    expect((await change(true)).status).toBe(200);
    expect(scheduleCancel).toHaveBeenCalledWith("sub_AAA");
    expect(syncSubscription).toHaveBeenCalledWith({}, "sub_AAA");
    expect(resumeSubscription).not.toHaveBeenCalled();
  });

  it("resumes a scheduled cancel", async () => {
    await change(false);
    expect(resumeSubscription).toHaveBeenCalledWith("sub_AAA");
    expect(syncSubscription).toHaveBeenCalledWith({}, "sub_AAA");
  });

  it.each([
    ["no subscription", { stripeSubscriptionId: null, subscriptionStatus: null }],
    ["an ended subscription", { subscriptionStatus: "canceled" }],
  ])("returns 409 for a QR with %s", async (_name, fields) => {
    mockFindOwned.mockResolvedValue({ ...ASSISTED_QR, ...fields } as never);
    expect((await change(true)).status).toBe(409);
    expect(scheduleCancel).not.toHaveBeenCalled();
  });
});
