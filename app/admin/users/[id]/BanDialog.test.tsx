/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

const mockBan = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/hooks/useUserAdmin", () => ({ useUserAdmin: () => ({ ban: mockBan, pending: null }) }));

import { BanDialog } from "./BanDialog";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function openDialog() {
  render(<BanDialog userId="maria" email="maria@joespizza.com" />);
  fireEvent.click(screen.getByRole("button", { name: "Ban…" }));
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: " chargeback abuse " } });
}

describe("BanDialog", () => {
  it("bans for good by default, with the reason", async () => {
    mockBan.mockResolvedValue(true);
    openDialog();
    fireEvent.click(screen.getByRole("button", { name: "Ban user" }));
    await waitFor(() => expect(mockBan).toHaveBeenCalledWith("chargeback abuse", null));
  });

  it("sends the chosen length in seconds", async () => {
    mockBan.mockResolvedValue(true);
    openDialog();
    fireEvent.change(screen.getByLabelText("How long"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Ban user" }));
    await waitFor(() => expect(mockBan).toHaveBeenCalledWith("chargeback abuse", 7 * 24 * 60 * 60));
  });

  it("needs a reason before banning", () => {
    render(<BanDialog userId="maria" email="maria@joespizza.com" />);
    fireEvent.click(screen.getByRole("button", { name: "Ban…" }));
    expect(screen.getByRole("button", { name: "Ban user" }).hasAttribute("disabled")).toBe(true);
  });
});
