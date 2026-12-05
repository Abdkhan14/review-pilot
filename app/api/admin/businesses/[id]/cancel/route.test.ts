import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/business-repo", () => ({ findById: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stripe", () => ({ cancelSubscriptionNow: vi.fn(), syncSubscription: vi.fn() }));

import { NextRequest } from "next/server";
import { findById } from "@/lib/business-repo";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { cancelSubscriptionNow, syncSubscription } from "@/lib/stripe";
import { POST } from "./route";

const mockSession = vi.mocked(getSessionUser);
const mockFindById = vi.mocked(findById);
const mockCancel = vi.mocked(cancelSubscriptionNow);
const mockSync = vi.mocked(syncSubscription);
const ADMIN = { id: "admin", name: "Admin", email: "admin@example.com", role: "admin" };
const LIVE = { id: "qr-1", stripeSubscriptionId: "sub_AAA", subscriptionStatus: "active" };

function cancel(): Promise<Response> {
  const req = new NextRequest("http://localhost/api/admin/businesses/qr-1/cancel", { method: "POST" });
  return POST(req, { params: Promise.resolve({ id: "qr-1" }) });
}

describe("POST /api/admin/businesses/[id]/cancel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession.mockResolvedValue(ADMIN);
  });

  it("refuses non-admins", async () => {
    mockSession.mockResolvedValue({ ...ADMIN, role: "user" });
    expect((await cancel()).status).toBe(403);
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it("returns 409 when there's no live subscription", async () => {
    mockFindById.mockResolvedValue({ ...LIVE, subscriptionStatus: "canceled" } as never);
    const res = await cancel();
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "no_live_subscription" });
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it("cancels in Stripe, then copies the ended subscription onto the QR", async () => {
    mockFindById.mockResolvedValue(LIVE as never);
    const calls: string[] = [];
    mockCancel.mockImplementation(async () => void calls.push("cancel"));
    mockSync.mockImplementation(async () => void calls.push("sync"));

    expect((await cancel()).status).toBe(204);
    expect(mockCancel).toHaveBeenCalledWith("sub_AAA");
    expect(mockSync).toHaveBeenCalledWith(db, "sub_AAA");
    expect(calls).toEqual(["cancel", "sync"]);
  });
});
