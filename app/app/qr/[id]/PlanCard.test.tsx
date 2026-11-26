/// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import type { PlanCardState } from "@/lib/plan";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { PlanCard } from "./PlanCard";

afterEach(() => cleanup());

const qr = { id: "biz_1", name: "Joe's Pizza" };
const trial = { started: true, generationsUsed: 3, generationLimit: 5, handoffsUsed: 1, handoffLimit: 2 };
const billing = { basicPaidOn: "Nov 5", periodEndsOn: "Dec 20", sponsoredPlan: null };

describe("PlanCard", () => {
  it.each<[PlanCardState, RegExp, string]>([
    ["trial", /Assisted · \$5\/mo/, "Generations"],
    ["basic", /Add Assisted · \$5\/mo/, "Paid Nov 5."],
    ["assisted", /Cancel Assisted/, "Renews Dec 20"],
    ["ending", /Resume Assisted/, "Ends Dec 20. No more charges."],
    ["past_due", /Update card/, "Your card was declined."],
    ["fell_back", /Restart Assisted · \$5\/mo/, "Assisted ended."],
  ])("shows the %s state with its action", (state, action, copy) => {
    render(<PlanCard qr={qr} state={state} trial={trial} billing={billing} />);
    expect(screen.getByRole("button", { name: action })).toBeDefined();
    expect(screen.getByText(new RegExp(copy.replace(/[.$]/g, "\\$&")))).toBeDefined();
  });

  it("offers Change card next to cancelling Assisted", () => {
    render(<PlanCard qr={qr} state="assisted" trial={trial} billing={billing} />);
    expect(screen.getByRole("button", { name: "Change card" })).toBeDefined();
  });

  it("says when an ending subscription leaves the QR inactive instead of on Basic", () => {
    render(<PlanCard qr={qr} state="ending" trial={trial} billing={{ ...billing, basicPaidOn: null }} />);
    expect(screen.getByText("After Dec 20 this QR goes inactive.")).toBeDefined();
  });

  it("has nothing to manage on a sponsored plan", () => {
    render(<PlanCard qr={qr} state="sponsored" trial={trial} billing={{ ...billing, sponsoredPlan: "Assisted" }} />);
    expect(screen.getByText(/covering this plan for you/)).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the ended trial when the QR is inactive", () => {
    render(<PlanCard qr={qr} state="inactive" trial={{ ...trial, handoffsUsed: 2 }} billing={billing} />);
    expect(screen.getByText("No plan")).toBeDefined();
    expect(screen.getByText("Free trial ended")).toBeDefined();
  });
});
