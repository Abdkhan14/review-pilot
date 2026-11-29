import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ auth: { api: { signOut: vi.fn() } } }));
vi.mock("@/lib/delete-account", () => ({ deleteAccount: vi.fn() }));

import { NextRequest } from "next/server";
import { auth } from "@/lib/auth-server";
import { getSessionUser } from "@/lib/session";
import { deleteAccount } from "@/lib/delete-account";
import { DELETE } from "./route";

const remove = () => DELETE(new NextRequest("http://localhost/api/app/account", { method: "DELETE" }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSessionUser).mockResolvedValue({ id: "usr_maria", name: "M", email: "m@x.com", role: "user" });
});

describe("DELETE /api/app/account", () => {
  it("signs the user out and deletes their account", async () => {
    expect((await remove()).status).toBe(204);
    expect(auth.api.signOut).toHaveBeenCalled();
    expect(deleteAccount).toHaveBeenCalledWith({}, "usr_maria");
  });

  it("returns 401 when signed out", async () => {
    vi.mocked(getSessionUser).mockResolvedValue(null);
    expect((await remove()).status).toBe(401);
    expect(deleteAccount).not.toHaveBeenCalled();
  });
});
