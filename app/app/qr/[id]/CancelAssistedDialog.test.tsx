/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const mockCancel = vi.fn();
vi.mock("@/hooks/useSubscription", () => ({
  useSubscription: () => ({ cancelAtPeriodEnd: mockCancel, resume: vi.fn(), loading: false }),
}));

import { toast } from "sonner";
import { CancelAssistedDialog } from "./CancelAssistedDialog";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CancelAssistedDialog", () => {
  it("explains the fallback and schedules the cancel on confirm", async () => {
    mockCancel.mockResolvedValue(true);
    render(<CancelAssistedDialog qrId="biz_1" qrName="Joe's Pizza" endsOn="Dec 20" fallsBackToBasic />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel Assisted" }));

    expect(screen.getByText(/then scans fall back to Basic and go straight to Google/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cancel at Dec 20" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Assisted will end on Dec 20"));
    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockRefresh).toHaveBeenCalled();
  });
});
