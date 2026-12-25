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
  it("starts with one blank card that becomes the first item", () => {
    const items = renderEditor([]);
    expect(screen.queryByRole("button", { name: /remove/i })).toBeNull();
    type("Name of item 1", "Mint Tea");
    type("Type of item 1", "Drinks");
    type("Description of item 1", "fresh mint, served hot");

    expect(items()).toEqual([{ name: "Mint Tea", type: "Drinks", description: "fresh mint, served hot" }]);
    expect(screen.getByText("1 of 50 items")).toBeDefined();
  });

  it("goes back to one blank card when the last item is removed", () => {
    const items = renderEditor([HUMMUS]);
    fireEvent.click(screen.getByRole("button", { name: "Remove Hummus" }));
    expect(items()).toEqual([]);
    expect((screen.getByLabelText("Name of item 1") as HTMLInputElement).value).toBe("");
  });

  it("starts a new card in the type of the card above it", () => {
    const items = renderEditor([HUMMUS]);
    addItem();
    expect(items()[1]).toEqual({ name: "", type: "Sides", description: "" });
  });

  it("removes the card whose remove button is clicked", () => {
    const items = renderEditor([HUMMUS, { name: "Falafel", type: "Sides", description: "" }]);
    fireEvent.click(screen.getByRole("button", { name: "Remove Hummus" }));
    expect(items().map((item) => item.name)).toEqual(["Falafel"]);
  });

  it("stops adding once the shop has the most items allowed", () => {
    renderEditor(Array.from({ length: CATALOG_LIMITS.items }, (_, i) => ({ ...HUMMUS, name: `Item ${i}` })));
    expect(screen.getByRole("button", { name: /add item/i })).toHaveProperty("disabled", true);
  });
});
