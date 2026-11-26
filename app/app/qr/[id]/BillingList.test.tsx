/// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { BillingList } from "./BillingList";

afterEach(() => cleanup());

describe("BillingList", () => {
  it("lists each payment with its date, item, amount and receipt", () => {
    render(
      <BillingList
        invoices={[
          { id: "in_2", date: new Date("2026-11-20T12:00:00Z"), plan: "assisted", amount: 500, currency: "usd", receiptUrl: "https://invoice.stripe.com/in_2" },
          { id: "in_1", date: new Date("2026-11-05T12:00:00Z"), plan: "basic", amount: 2000, currency: "usd", receiptUrl: "https://invoice.stripe.com/in_1" },
        ]}
      />,
    );
    const rows = screen.getAllByRole("row").slice(1).map((row) => row.textContent);
    expect(rows).toEqual(["Nov 20, 2026Assisted$5.00Receipt", "Nov 5, 2026Basic (lifetime)$20.00Receipt"]);
    expect(screen.getAllByRole("link", { name: "Receipt" })[1].getAttribute("href")).toBe("https://invoice.stripe.com/in_1");
  });

  it("says when there are no payments yet", () => {
    render(<BillingList invoices={[]} />);
    expect(screen.getByText("No payments yet.")).toBeDefined();
  });
});
