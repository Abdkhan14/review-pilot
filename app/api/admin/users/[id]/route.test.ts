import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/delete-account", () => ({ deleteAccount: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: vi.fn() } } }));

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { deleteAccount } from "@/lib/delete-account";
import { getSessionUser } from "@/lib/session";
import { DELETE } from "./route";

const mockSession = vi.mocked(getSessionUser);
const mockFindUser = vi.mocked(db.user.findUnique);
const mockDeleteAccount = vi.mocked(deleteAccount);
const ADMIN = { id: "admin", name: "Admin", email: "admin@example.com", role: "admin" };

function deleteUser(id: string): Promise<Response> {
  const req = new NextRequest(`http://localhost/api/admin/users/${id}`, { method: "DELETE" });
  return DELETE(req, { params: Promise.resolve({ id }) });
}

describe("DELETE /api/admin/users/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession.mockResolvedValue(ADMIN);
  });

  it("refuses anyone who isn't an admin", async () => {
    mockSession.mockResolvedValue(null);
    expect((await deleteUser("maria")).status).toBe(401);
    mockSession.mockResolvedValue({ ...ADMIN, id: "maria", role: "user" });
    expect((await deleteUser("sam")).status).toBe(403);
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });

  it("won't let an admin delete themselves", async () => {
    const res = await deleteUser("admin");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "cannot_delete_self" });
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown user", async () => {
    mockFindUser.mockResolvedValue(null);
    expect((await deleteUser("nobody")).status).toBe(404);
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });

  it("deletes the account with its QRs and subscriptions", async () => {
    mockFindUser.mockResolvedValue({ id: "maria" } as never);
    expect((await deleteUser("maria")).status).toBe(204);
    expect(mockDeleteAccount).toHaveBeenCalledWith(db, "maria");
  });
});
