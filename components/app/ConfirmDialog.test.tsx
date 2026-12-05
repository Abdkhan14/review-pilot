/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";
import { TypedConfirmDialog } from "./TypedConfirmDialog";

const PROPS = {
  open: true,
  onOpenChange: vi.fn(),
  title: "Delete maria@joespizza.com?",
  consequences: ["Deletes 5 QRs"],
  confirmLabel: "Delete account",
  cancelLabel: "Cancel",
  busy: false,
  onConfirm: vi.fn(),
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ConfirmDialog", () => {
  it("lists the consequences and confirms on click", () => {
    render(<ConfirmDialog {...PROPS} />);
    expect(screen.getByText("· Deletes 5 QRs")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    expect(PROPS.onConfirm).toHaveBeenCalled();
  });

  it("keeps the confirm button off while busy", () => {
    render(<ConfirmDialog {...PROPS} busy />);
    expect(screen.getByRole("button", { name: "Delete account" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("TypedConfirmDialog", () => {
  it("enables confirm only once the text is typed", () => {
    render(<TypedConfirmDialog {...PROPS} confirmText="delete" />);
    const confirm = screen.getByRole("button", { name: "Delete account" });
    expect(confirm.hasAttribute("disabled")).toBe(true);

    fireEvent.change(screen.getByLabelText("Type delete to confirm"), { target: { value: "DELETE" } });
    expect(confirm.hasAttribute("disabled")).toBe(false);
  });
});
