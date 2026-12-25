import { describe, it, expect } from "vitest";
import { parseCatalog, sampleItems, shopCatalog, splitItem, type CatalogItem } from "./catalog-items";

// ─── splitItem ───────────────────────────────────────────────────────────────

describe("splitItem", () => {
  it("returns name only when there are no parentheses", () => {
    const result = splitItem("Chicken Shawarma");
    expect(result.name).toBe("Chicken Shawarma");
    expect(result.description).toBeUndefined();
  });

  it("splits a trailing parenthetical into name and description", () => {
    const result = splitItem("Chicken Saj Arabi Platter (chicken shawarma on saj bread)");
    expect(result.name).toBe("Chicken Saj Arabi Platter");
    expect(result.description).toBe("chicken shawarma on saj bread");
  });

  it("trims surrounding whitespace from name and description", () => {
    const result = splitItem("  Mixed Grill Platter  ( assorted grilled meats )  ");
    expect(result.name).toBe("Mixed Grill Platter");
    expect(result.description).toBe("assorted grilled meats");
  });

  it("falls back to the full string when the name portion is empty", () => {
    const result = splitItem("(just a description)");
    expect(result.name).toBe("(just a description)");
    expect(result.description).toBeUndefined();
  });

  it("falls back to the full string when parentheses contain only whitespace", () => {
    const result = splitItem("Item Name (   )");
    expect(result.name).toBe("Item Name (   )");
    expect(result.description).toBeUndefined();
  });

  it("does not split on mid-string parentheses — only trailing ones", () => {
    // "(combo)" in the middle followed by more text — not a trailing group.
    const result = splitItem("Foo (combo) Platter");
    expect(result.name).toBe("Foo (combo) Platter");
    expect(result.description).toBeUndefined();
  });

  it("handles a simple name with no whitespace before the parenthesis", () => {
    const result = splitItem("Hummus(chickpea dip)");
    expect(result.name).toBe("Hummus");
    expect(result.description).toBe("chickpea dip");
  });
});

// ─── parseCatalog ────────────────────────────────────────────────────────────

const names = (items: CatalogItem[]) => items.map((item) => item.name);

describe("parseCatalog", () => {
  it("returns empty prose and no items for an empty string", () => {
    expect(parseCatalog("")).toEqual({ prose: "", items: [] });
  });

  it("treats plain prose with no bullets as prose only", () => {
    const notes = "Always mention the open kitchen.\nDon't talk about wait times.";
    expect(parseCatalog(notes)).toEqual({ prose: notes, items: [] });
  });

  it("gives bullets with no heading an empty type", () => {
    const result = parseCatalog("- Chicken Shawarma\n- Mixed Grill");
    expect(result.items).toEqual([
      { name: "Chicken Shawarma", type: "", description: "" },
      { name: "Mixed Grill", type: "", description: "" },
    ]);
    expect(result.prose).toBe("");
  });

  it.each(["*", "•"])("parses %s bullets", (bullet) => {
    const result = parseCatalog(`${bullet} Hummus\n${bullet} Pita`);
    expect(names(result.items)).toEqual(["Hummus", "Pita"]);
  });

  it("uses the # heading above an item as its type", () => {
    const result = parseCatalog("# Mains\n- Shawarma\n\n## Sides\n- Hummus");
    expect(result.items).toEqual([
      { name: "Shawarma", type: "Mains", description: "" },
      { name: "Hummus", type: "Sides", description: "" },
    ]);
  });

  it("splits a trailing parenthetical into the description", () => {
    const result = parseCatalog("- Chicken Saj Arabi Platter (chicken shawarma on saj bread)");
    expect(result.items).toEqual([
      { name: "Chicken Saj Arabi Platter", type: "", description: "chicken shawarma on saj bread" },
    ]);
  });

  it("separates prose from items", () => {
    const notes =
      "Always mention the open kitchen.\n\n# Mains\n- Shawarma\n- Mixed Grill\n\n# Sides\n- Hummus";
    const result = parseCatalog(notes);
    expect(result.prose).toBe("Always mention the open kitchen.");
    expect(names(result.items)).toEqual(["Shawarma", "Mixed Grill", "Hummus"]);
  });

  it("trims trailing whitespace from item names", () => {
    const result = parseCatalog("- Chicken Shawarma   \n- Mixed Grill\t");
    expect(names(result.items)).toEqual(["Chicken Shawarma", "Mixed Grill"]);
  });
});

// ─── shopCatalog ─────────────────────────────────────────────────────────────

describe("shopCatalog", () => {
  it("reads stored items and leaves the notes as prose, bullets included", () => {
    const hummus = { name: "Hummus", type: "Sides", description: "chickpea dip" };
    const catalog = shopCatalog({
      customInstructions: "Ask for Sam.\n- cash only",
      catalogItems: JSON.stringify([hummus]),
    });
    expect(catalog).toEqual({ prose: "Ask for Sam.\n- cash only", items: [hummus] });
  });

  it("parses the notes of a shop with no stored items", () => {
    const catalog = shopCatalog({ customInstructions: "Ask for Sam.\n\n# Sides\n- Hummus", catalogItems: null });
    expect(catalog).toEqual({
      prose: "Ask for Sam.",
      items: [{ name: "Hummus", type: "Sides", description: "" }],
    });
  });

  it("is empty for a shop with neither", () => {
    expect(shopCatalog({ customInstructions: null, catalogItems: null })).toEqual({ prose: "", items: [] });
  });
});

// ─── sampleItems ─────────────────────────────────────────────────────────────

const sampleNames = (notes: string, n?: number) => names(sampleItems(parseCatalog(notes), n));

describe("sampleItems", () => {
  it("returns empty array when catalog has no items", () => {
    expect(sampleItems({ prose: "Some prose", items: [] })).toEqual([]);
  });

  it("returns at most 3 items, without duplicates", () => {
    const result = sampleNames("- A\n- B\n- C\n- D\n- E");
    expect(result).toHaveLength(3);
    expect(new Set(result).size).toBe(3);
  });

  it("uses the whole catalog when it is smaller than n", () => {
    expect(sampleNames("- X\n- Y", 3).sort()).toEqual(["X", "Y"]);
  });

  it("respects a custom n parameter", () => {
    expect(sampleNames("- A\n- B\n- C\n- D\n- E", 2)).toHaveLength(2);
  });

  it("picks one item from each type before taking a second from any", () => {
    const notes = "# G1\n- A1\n- A2\n- A3\n\n# G2\n- B1\n- B2\n\n# G3\n- C1";
    const picked = sampleItems(parseCatalog(notes));
    expect(picked.map((item) => item.type).sort()).toEqual(["G1", "G2", "G3"]);
  });

  it("treats types that differ only by case as one group", () => {
    const catalog = parseCatalog("# Mains\n- A\n- B\n- C\n\n# mains\n- D\n\n# Sides\n- E\n\n# Drinks\n- F");
    const types = sampleItems(catalog).map((item) => item.type.toLowerCase());
    expect(types.sort()).toEqual(["drinks", "mains", "sides"]);
  });
});
