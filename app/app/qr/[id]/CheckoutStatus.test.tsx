/// @vitest-environment jsdom
import { render, screen, cleanup, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
vi.mock("@/hooks/api", () => ({ api: { get: vi.fn() } }));

import { api } from "@/hooks/api";
import { CheckoutStatus } from "./CheckoutStatus";

const mockGet = vi.mocked(api.get);
const paid = (basicPaid: boolean) => ({ data: { basicPaid, assistedActive: false } });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("CheckoutStatus", () => {
  it("confirms once the webhook has recorded the payment, then refreshes the page", async () => {
    mockGet.mockResolvedValueOnce(paid(false)).mockResolvedValueOnce(paid(true));
    render(<CheckoutStatus qrId="biz_1" checkout="success" plan="basic" qrInactive />);
    expect(screen.getByText("Confirming your payment…")).toBeDefined();

    await act(() => vi.advanceTimersByTimeAsync(2_000));

    expect(screen.getByText("Basic is active")).toBeDefined();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("stops polling after 30 seconds without confirmation", async () => {
    mockGet.mockResolvedValue(paid(false));
    render(<CheckoutStatus qrId="biz_1" checkout="success" plan="basic" qrInactive />);

    await act(() => vi.advanceTimersByTimeAsync(32_000));

    expect(screen.getByText("Still confirming your payment")).toBeDefined();
    const calls = mockGet.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(mockGet).toHaveBeenCalledTimes(calls);
  });

  it("tells an owner whose new QR wasn't paid that it's saved but inactive", () => {
    render(<CheckoutStatus qrId="biz_1" checkout="cancelled" plan={null} qrInactive />);
    expect(screen.getByText(/your qr is saved but not active yet/i)).toBeDefined();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
