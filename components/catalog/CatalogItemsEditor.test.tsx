/// @vitest-environment jsdom
import { useState } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { CATALOG_LIMITS, type CatalogItem } from "@/lib/catalog-items";
import { CatalogItemsEditor } from "./CatalogItemsEditor";

afterEach(cleanup);

const HUMMUS = { name: "Hummus", type: "Sides", description: "chickpea dip" };

function renderEditor(initial: CatalogItem[]) {
  let current = initial;
  function Harness() {
    const [items, setItems] = useState(initial);
    current = items;
    return <CatalogItemsEditor items={items} onChange={setItems} />;
  }
  render(<Harness />);
  return () => current;
}

const addItem = () => fireEvent.click(screen.getByRole("button", { name: /add item/i }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("CatalogItemsEditor", () => {
  it("adds an item row by row", () => {
    const items = renderEditor([]);
    addItem();
    type("Name of item 1", "Mint Tea");
    type("Type of item 1", "Drinks");
    type("Description of item 1", "fresh mint, served hot");

    expect(items()).toEqual([{ name: "Mint Tea", type: "Drinks", description: "fresh mint, served hot" }]);
    expect(screen.getByText("1 of 50 items")).toBeDefined();
  });

  it("starts a new row in the type of the row above it", () => {
    const items = renderEditor([HUMMUS]);
    addItem();
    expect(items()[1]).toEqual({ name: "", type: "Sides", description: "" });
  });

  it("removes the row whose remove button is clicked", () => {
    const items = renderEditor([HUMMUS, { name: "Falafel", type: "Sides", description: "" }]);
    fireEvent.click(screen.getByRole("button", { name: "Remove Hummus" }));
    expect(items().map((item) => item.name)).toEqual(["Falafel"]);
  });

  it("stops adding once the shop has the most items allowed", () => {
    renderEditor(Array.from({ length: CATALOG_LIMITS.items }, (_, i) => ({ ...HUMMUS, name: `Item ${i}` })));
    expect(screen.getByRole("button", { name: /add item/i })).toHaveProperty("disabled", true);
  });
});
