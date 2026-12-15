import { describe, it, expect } from "vitest";
import { CATALOG_LIMITS } from "./catalog-items";
import { catalogItemsInput } from "./catalog-items-input";

const error = (input: unknown) => catalogItemsInput.safeParse(input).error?.issues[0].message;

describe("catalogItemsInput", () => {
  it("trims each field and encodes the list as JSON", () => {
    const stored = catalogItemsInput.parse([{ name: " Hummus ", type: "Sides ", description: " chickpea dip" }, { name: "Mint Tea" }]);
    expect(JSON.parse(stored)).toEqual([
      { name: "Hummus", type: "Sides", description: "chickpea dip" },
      { name: "Mint Tea", type: "", description: "" },
    ]);
  });

  it("rejects an item with no name", () => {
    expect(error([{ name: "  ", type: "Sides", description: "" }])).toBe("every item needs a name");
  });

  it("rejects more items than a shop may have", () => {
    const tooMany = Array.from({ length: CATALOG_LIMITS.items + 1 }, (_, i) => ({ name: `Item ${i}` }));
    expect(error(tooMany)).toBe("a shop can have at most 50 items");
  });
});
