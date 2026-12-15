/// @vitest-environment jsdom
import { useState } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import type { CatalogItem } from "@/lib/catalog-items";
import { ShopDetailsFields } from "./ShopDetailsFields";

afterEach(cleanup);

function Harness() {
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<CatalogItem[]>([]);
  return <ShopDetailsFields notes={notes} items={items} onNotesChange={setNotes} onItemsChange={setItems} />;
}

describe("ShopDetailsFields", () => {
  it("says what the block is for and keeps drawing attention once it is filled in", () => {
    render(<Harness />);
    expect(screen.getByText(/helps your customers write their review/i)).toBeDefined();

    fireEvent.change(screen.getByLabelText("Shop notes"), { target: { value: "Ask for Sam" } });
    fireEvent.change(screen.getByLabelText("Name of item 1"), { target: { value: "Hummus" } });
    expect(screen.getByTestId("pulse-dot")).toBeDefined();
  });
});
