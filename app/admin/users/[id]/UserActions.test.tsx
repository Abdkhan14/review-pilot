/// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/hooks/useUserAdmin", () => ({ useUserAdmin: () => ({ pending: null }) }));
vi.mock("@/hooks/useDeleteUser", () => ({ useDeleteUser: () => ({ loading: false }) }));

import { UserActions } from "./UserActions";

const MARIA = { id: "maria", email: "maria@joespizza.com", firstName: "Maria" };
const BASE = {
  user: MARIA,
  banned: false,
  isAdmin: false,
  isYou: false,
  deletion: { qrCount: 5, liveSubscriptionCount: 2 },
};

afterEach(cleanup);

describe("UserActions", () => {
  it("offers log in as and ban for an active user", () => {
    render(<UserActions {...BASE} />);
    expect(screen.getByRole("button", { name: "Log in as Maria" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ban…" })).toBeTruthy();
  });

  it("hides log in as and offers unban while banned", () => {
    render(<UserActions {...BASE} banned />);
    expect(screen.queryByRole("button", { name: /log in as/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Unban" })).toBeTruthy();
  });

  it("hides log in as for admins", () => {
    render(<UserActions {...BASE} isAdmin />);
    expect(screen.queryByRole("button", { name: /log in as/i })).toBeNull();
  });

  it("shows nothing on your own page", () => {
    const { container } = render(<UserActions {...BASE} isYou />);
    expect(container.textContent).toBe("");
  });
});
