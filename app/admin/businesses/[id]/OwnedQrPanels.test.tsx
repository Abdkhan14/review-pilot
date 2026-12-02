/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

const mockSave = vi.fn();
vi.mock("./useSaveQr", () => ({ useSaveQr: () => ({ save: mockSave, saving: false }) }));

import { LimitsPanel } from "./LimitsPanel";
import { SponsorPanel } from "./SponsorPanel";
import { TrialPanel } from "./TrialPanel";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SponsorPanel", () => {
  it("sponsors a plan, and None removes it", () => {
    render(<SponsorPanel id="qr-1" sponsoredPlan="BASIC" />);

    fireEvent.click(screen.getByLabelText(/Assisted/));
    expect(mockSave).toHaveBeenCalledWith({ sponsoredPlan: "ASSISTED" }, "Sponsored");

    fireEvent.click(screen.getByLabelText(/None/));
    expect(mockSave).toHaveBeenCalledWith({ sponsoredPlan: null }, "Sponsorship removed");
  });
});

describe("LimitsPanel", () => {
  const PROPS = { id: "qr-1", dailyHandoffLimit: null, limitsDisabled: false, globalLimit: 6 };

  it("saves this QR's own limit and the cap switch", async () => {
    render(<LimitsPanel {...PROPS} />);
    fireEvent.change(screen.getByLabelText("Daily handoff limit"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Save limits" }));
    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({ dailyHandoffLimit: 10, limitsDisabled: true }, "Limits saved"),
    );
  });

  it("goes back to the global limit", () => {
    render(<LimitsPanel {...PROPS} dailyHandoffLimit={10} />);
    fireEvent.click(screen.getByRole("button", { name: "Use global (6)" }));
    fireEvent.click(screen.getByRole("button", { name: "Save limits" }));
    expect(mockSave).toHaveBeenCalledWith({ dailyHandoffLimit: null, limitsDisabled: false }, "Limits saved");
  });
});

describe("TrialPanel", () => {
  const COUNTS = { generations: { used: 4, limit: 5 }, handoffs: { used: 2, limit: 2 } };

  it("restarts a trial", () => {
    render(<TrialPanel id="qr-1" startedOn="Nov 2" {...COUNTS} />);
    fireEvent.click(screen.getByRole("button", { name: "Restart trial" }));
    expect(mockSave).toHaveBeenCalledWith({ restartTrial: true }, "Trial restarted");
  });

  it("has nothing to restart when the QR never had a trial", () => {
    render(<TrialPanel id="qr-1" startedOn={null} {...COUNTS} />);
    expect(screen.getByText("No trial on this QR.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restart trial" })).toBeNull();
  });
});
