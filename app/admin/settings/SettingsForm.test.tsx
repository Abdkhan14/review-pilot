/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

const mockSave = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/hooks/useSaveSettings", () => ({ useSaveSettings: () => ({ saveSettings: mockSave, saving: false }) }));

import { DEFAULT_LIMITS, type LimitKey, type SettingRow } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

const ROWS: SettingRow[] = (Object.keys(DEFAULT_LIMITS) as LimitKey[]).map((key) => ({
  key,
  value: DEFAULT_LIMITS[key],
  defaultValue: DEFAULT_LIMITS[key],
  changed: false,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SettingsForm", () => {
  it("saves only the limits that were edited", async () => {
    mockSave.mockResolvedValue(true);
    render(<SettingsForm rows={ROWS} />);
    const save = screen.getByRole("button", { name: "Save settings" });
    expect(save.hasAttribute("disabled")).toBe(true);

    fireEvent.change(screen.getByLabelText("Generations per QR"), { target: { value: "10" } });
    fireEvent.click(save);
    await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ "trial.generationLimit": 10 }));
  });

  it("won't save a negative or fractional limit", () => {
    render(<SettingsForm rows={ROWS} />);
    fireEvent.change(screen.getByLabelText("Handoffs per QR"), { target: { value: "-1" } });
    expect(screen.getByRole("button", { name: "Save settings" }).hasAttribute("disabled")).toBe(true);
  });

  it("resets a changed limit to its default", async () => {
    mockSave.mockResolvedValue(true);
    const rows = ROWS.map((row) =>
      row.key === "assisted.dailyHandoffLimit" ? { ...row, value: 8, changed: true } : row,
    );
    render(<SettingsForm rows={rows} />);
    expect(screen.getByText("Changed")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Reset to 6" }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ "assisted.dailyHandoffLimit": null }));
  });
});
