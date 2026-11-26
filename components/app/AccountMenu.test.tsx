/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush, refresh: vi.fn() }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));
const mockOpenPortal = vi.fn();
const mockDeleteAccount = vi.fn();
vi.mock("@/hooks/useDeleteAccount", () => ({
  useDeleteAccount: () => ({ deleteAccount: mockDeleteAccount, loading: false }),
}));
vi.mock("@/hooks/usePortal", () => ({ usePortal: () => ({ openPortal: mockOpenPortal, opening: false }) }));

import { authClient } from "@/lib/auth-client";
import { AccountMenu } from "./AccountMenu";

const MARIA = {
  name: "Maria Lopez",
  email: "maria@joespizza.com",
  hasPaid: false,
  qrCount: 5,
  liveSubscriptionCount: 2,
};

const mockSignOut = vi.mocked(authClient.signOut);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function openMenu() {
  render(<AccountMenu {...MARIA} />);
  fireEvent.keyDown(screen.getByRole("button", { name: /maria lopez/i }), { key: "Enter" });
}

describe("AccountMenu", () => {
  it("shows the initials and name on the trigger", () => {
    render(<AccountMenu {...MARIA} />);
    expect(screen.getByRole("button").textContent).toBe("MLMaria Lopez");
  });

  it("shows the email once opened", () => {
    openMenu();
    expect(screen.getByText("maria@joespizza.com")).toBeDefined();
  });

  it("signs out and returns to the home page", () => {
    mockSignOut.mockImplementation((async (opts: { fetchOptions: { onSuccess: () => void } }) =>
      opts.fetchOptions.onSuccess()) as never);
    openMenu();

    fireEvent.click(screen.getByRole("menuitem", { name: /sign out/i }));

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("opens Stripe's portal from Payment method, only for owners who have paid", () => {
    mockOpenPortal.mockResolvedValue(true);
    render(<AccountMenu {...MARIA} hasPaid />);
    fireEvent.keyDown(screen.getByRole("button", { name: /maria lopez/i }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: /payment method/i }));
    expect(mockOpenPortal).toHaveBeenCalledWith("/app");
  });

  it("hides Payment method for owners who have never paid", () => {
    openMenu();
    expect(screen.queryByRole("menuitem", { name: /payment method/i })).toBeNull();
  });

  it("deletes the account only after the user types delete", async () => {
    mockDeleteAccount.mockResolvedValue(true);
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /delete account/i }));

    expect(screen.getByText(/all 5 of your QR codes/)).toBeDefined();
    expect(screen.getByText(/2 Assisted subscriptions are cancelled now/)).toBeDefined();
    const confirm = screen.getByRole("button", { name: "Delete account" });
    expect(confirm).toHaveProperty("disabled", true);

    fireEvent.change(screen.getByLabelText(/type delete to confirm/i), { target: { value: "DELETE" } });
    fireEvent.click(confirm);

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/"));
    expect(mockDeleteAccount).toHaveBeenCalledTimes(1);
  });
});
