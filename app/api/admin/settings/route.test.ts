import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/settings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/settings")>()),
  listSettings: vi.fn().mockResolvedValue([]),
  saveSettings: vi.fn(),
}));

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { saveSettings } from "@/lib/settings";
import { GET, PATCH } from "./route";

const mockSession = vi.mocked(getSessionUser);
const mockSave = vi.mocked(saveSettings);
const ADMIN = { id: "admin", name: "Admin", email: "admin@example.com", role: "admin" };

function patch(body: unknown): Promise<Response> {
  return PATCH(
    new NextRequest("http://localhost/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("/api/admin/settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession.mockResolvedValue(ADMIN);
  });

  it("refuses anyone who isn't an admin", async () => {
    mockSession.mockResolvedValue(null);
    expect((await GET(new NextRequest("http://localhost/api/admin/settings"))).status).toBe(401);
    mockSession.mockResolvedValue({ ...ADMIN, role: "user" });
    expect((await patch({ "trial.generationLimit": 10 })).status).toBe(403);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves new values and resets with null", async () => {
    const res = await patch({ "trial.generationLimit": 10, "assisted.dailyHandoffLimit": null });
    expect(res.status).toBe(200);
    expect(mockSave).toHaveBeenCalledWith(db, { "trial.generationLimit": 10, "assisted.dailyHandoffLimit": null });
  });

  it.each([
    [{ "trial.unknown": 3 }],
    [{ "trial.generationLimit": -1 }],
    [{ "trial.generationLimit": 2.5 }],
    [{}],
  ])("rejects %j", async (body) => {
    expect((await patch(body)).status).toBe(400);
    expect(mockSave).not.toHaveBeenCalled();
  });
});
