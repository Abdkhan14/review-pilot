/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
vi.mock("@/hooks/usePlaceSearch", () => ({ usePlaceSearch: vi.fn() }));
vi.mock("@/hooks/useCreateQr", () => ({ useCreateQr: vi.fn() }));

import { usePlaceSearch } from "@/hooks/usePlaceSearch";
import { useCreateQr } from "@/hooks/useCreateQr";
import { NewQrForm } from "./NewQrForm";

const mockCreateQr = vi.fn();
const LIMITS = { trialGenerations: 5, trialHandoffs: 2, assistedDailyHandoffs: 6 };
const JOES = { placeId: "ChIJ_joes", name: "Joe's Pizza", address: "214 Mulberry St" };

beforeEach(() => {
  vi.mocked(usePlaceSearch).mockReturnValue({
    query: "joe",
    setQuery: vi.fn(),
    state: { status: "results", places: [JOES] },
    sessionToken: "tok",
    reset: vi.fn(),
  });
  vi.mocked(useCreateQr).mockReturnValue({ createQr: mockCreateQr, loading: false, error: null });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const submit = () => fireEvent.click(screen.getByRole("button", { name: /create qr and start trial/i }));

describe("NewQrForm", () => {
  it("asks for a shop before creating anything", () => {
    render(<NewQrForm trialUse={null} limits={LIMITS} />);
    submit();
    expect(screen.getByText("Pick your shop from the list.")).toBeDefined();
    expect(mockCreateQr).not.toHaveBeenCalled();
  });

  it("creates a trial QR for the picked shop and opens it", async () => {
    mockCreateQr.mockResolvedValue({ id: "biz_1", slug: "joes-ab12" });
    render(<NewQrForm trialUse={null} limits={LIMITS} />);

    fireEvent.mouseDown(screen.getByRole("option", { name: /joe's pizza/i }));
    fireEvent.change(screen.getByLabelText("Shop notes"), { target: { value: "Try the knots" } });
    fireEvent.change(screen.getByLabelText("Name of item 1"), { target: { value: "Garlic Knots" } });
    submit();

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/app/qr/biz_1"));
    expect(mockCreateQr).toHaveBeenCalledWith({
      placeId: "ChIJ_joes",
      notes: "Try the knots",
      catalogItems: [{ name: "Garlic Knots", type: "", description: "" }],
      plan: "trial",
      sessionToken: "tok",
    });
  });

  it("leaves shop notes and menu items out of a Basic QR, which writes no drafts", async () => {
    mockCreateQr.mockResolvedValue({ id: "biz_1", slug: "joes-ab12", checkoutUrl: null });
    render(<NewQrForm trialUse={null} limits={LIMITS} />);

    fireEvent.mouseDown(screen.getByRole("option", { name: /joe's pizza/i }));
    fireEvent.change(screen.getByLabelText("Shop notes"), { target: { value: "Try the knots" } });
    fireEvent.click(screen.getByRole("radio", { name: /basic/i }));
    expect(screen.queryByLabelText("Shop notes")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment · $20" }));

    await waitFor(() =>
      expect(mockCreateQr).toHaveBeenCalledWith(expect.objectContaining({ plan: "basic", notes: "", catalogItems: [] })),
    );
  });

  it("disables the trial once the account has used it and starts on Basic", () => {
    render(<NewQrForm trialUse={{ date: "Nov 2", qrName: "Joe's Pizza" }} limits={LIMITS} />);
    expect(screen.getByRole("radio", { name: /free trial/i })).toHaveProperty("disabled", true);
    expect(screen.getByText("You used your free trial on Joe's Pizza on Nov 2.")).toBeDefined();
    expect(screen.getByRole("radio", { name: /basic/i })).toHaveProperty("checked", true);
    expect(screen.getByRole("button", { name: "Continue to payment · $20" })).toBeDefined();
  });

  it("sends a paid plan to Stripe checkout", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    mockCreateQr.mockResolvedValue({ id: "biz_1", slug: "joes-ab12", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_1" });
    render(<NewQrForm trialUse={null} limits={LIMITS} />);

    fireEvent.mouseDown(screen.getByRole("option", { name: /joe's pizza/i }));
    fireEvent.click(screen.getByRole("radio", { name: /assisted/i }));
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment · $5/mo" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_1"));
    expect(mockCreateQr).toHaveBeenCalledWith(expect.objectContaining({ plan: "assisted" }));
    expect(screen.getByRole("button", { name: /opening checkout/i })).toHaveProperty("disabled", true);
    vi.unstubAllGlobals();
  });

  it("opens the saved QR when checkout couldn't start", async () => {
    mockCreateQr.mockResolvedValue({ id: "biz_1", slug: "joes-ab12", checkoutUrl: null });
    render(<NewQrForm trialUse={null} limits={LIMITS} />);
    fireEvent.mouseDown(screen.getByRole("option", { name: /joe's pizza/i }));
    fireEvent.click(screen.getByRole("radio", { name: /basic/i }));
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment · $20" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/app/qr/biz_1?checkout=failed"));
  });
});
