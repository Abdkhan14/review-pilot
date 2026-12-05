/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

const mockPush = vi.fn();
const mockStop = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush, refresh: vi.fn() }) }));
vi.mock("@/hooks/useUserAdmin", () => ({
  useUserAdmin: () => ({ stopImpersonating: mockStop, pending: null }),
}));

import { ImpersonationBanner } from "./ImpersonationBanner";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ImpersonationBanner", () => {
  it("names the user and returns to their admin page on stop", async () => {
    mockStop.mockResolvedValue(true);
    render(<ImpersonationBanner userId="maria" email="maria@joespizza.com" />);
    expect(screen.getByText(/logged in as maria@joespizza.com/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Stop and return to admin" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/admin/users/maria"));
  });

  it("stays put when stopping fails", async () => {
    mockStop.mockResolvedValue(false);
    render(<ImpersonationBanner userId="maria" email="maria@joespizza.com" />);
    fireEvent.click(screen.getByRole("button", { name: "Stop and return to admin" }));
    await waitFor(() => expect(mockStop).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });
});
