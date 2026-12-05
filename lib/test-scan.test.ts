import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));

import { getSessionUser } from "@/lib/session";
import { isTestScan } from "./test-scan";

const mockSession = vi.mocked(getSessionUser);
const HEADERS = new Headers();
const MARIA = { id: "usr_maria", name: "Maria", email: "maria@joespizza.com" };

describe("isTestScan", () => {
  beforeEach(() => vi.clearAllMocks());

  it("honours testing=true from an admin", async () => {
    mockSession.mockResolvedValue({ ...MARIA, role: "admin" });
    expect(await isTestScan("true", HEADERS)).toBe(true);
  });

  it("refuses owners and signed-out visitors", async () => {
    mockSession.mockResolvedValue({ ...MARIA, role: "user" });
    expect(await isTestScan("true", HEADERS)).toBe(false);
    mockSession.mockResolvedValue(null);
    expect(await isTestScan("true", HEADERS)).toBe(false);
  });

  it("never reads the session for an ordinary scan", async () => {
    expect(await isTestScan(undefined, HEADERS)).toBe(false);
    expect(await isTestScan(null, HEADERS)).toBe(false);
    expect(mockSession).not.toHaveBeenCalled();
  });
});
