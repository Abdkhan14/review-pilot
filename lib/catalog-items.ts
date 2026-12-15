/**
 * A shop's catalog items, and how drafts pick from them.
 *
 * Older shops keep their items inside customInstructions, in this format:
 *   Optional prose lines (override guidance for the model).
 *
 *   # Group heading
 *   - Item A
 *   - Item B
 *
 * Items are lines starting with "- ", "* ", or "• ".
 * Group headings are markdown-style "#" lines.
 * Everything else is prose and is left untouched for the model.
 */

/** Number of review drafts generated per request. All sizing in this module uses this constant. */
export const DRAFT_COUNT = 3;

/** The most a shop may save: how many items, and how long each field may be. */
export const CATALOG_LIMITS = { items: 50, name: 80, type: 40, description: 200 } as const;

/** One thing the shop sells. Drafts are spread across types; the description is context for the model only. */
export type CatalogItem = { name: string; type: string; description: string };

export type Catalog = {
  /** Non-item lines joined together — the override guidance prose. */
  prose: string;
  /** Every item. For items parsed from notes, the type is the "#" heading above them, or "" with none. */
  items: CatalogItem[];
};

/**
 * Splits a raw catalog item string into its display name and optional
 * in-parentheses description.
 *
 * Input formats:
 *   "Chicken Saj Arabi Platter (chicken shawarma on saj bread)"  →  name + description
 *   "Chicken Shawarma"                                           →  name only
 *
 * Falls back to the whole string as the name when:
 *   - there are no trailing parentheses
 *   - the parentheses are unbalanced
 *   - the name or description portion is empty after trimming
 */
export function splitItem(raw: string): { name: string; description?: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (!match) return { name: trimmed };
  const name = match[1].trim();
  const description = match[2].trim();
  if (!name || !description) return { name: trimmed };
  return { name, description };
}

/** Parse raw customInstructions into prose + items. */
export function parseCatalog(notes: string): Catalog {
  const proseLines: string[] = [];
  const items: CatalogItem[] = [];
  let type = "";

  for (const raw of notes.split("\n")) {
    const line = raw.trimEnd();

    // Group heading
    if (/^#+\s+\S/.test(line)) {
      type = line.replace(/^#+\s+/, "").trim();
      continue;
    }

    // Bullet item
    if (/^[-*•]\s+\S/.test(line)) {
      const { name, description = "" } = splitItem(line.replace(/^[-*•]\s+/, ""));
      items.push({ name, type, description });
      continue;
    }

    // Everything else is prose (blank lines included for readability).
    proseLines.push(line);
  }

  return { prose: proseLines.join("\n").trim(), items };
}

/** Rows left without a name are unfinished, so they are never saved. */
export function namedItems(items: CatalogItem[]): CatalogItem[] {
  return items.filter((item) => item.name.trim() !== "");
}

/**
 * A shop's notes and items. Rows saved before items had their own column
 * still hold them as bullets inside customInstructions.
 */
export function shopCatalog(shop: { customInstructions: string | null; catalogItems: string | null }): Catalog {
  const notes = shop.customInstructions ?? "";
  if (shop.catalogItems === null) return parseCatalog(notes);
  return { prose: notes.trim(), items: JSON.parse(shop.catalogItems) as CatalogItem[] };
}

/** Items that share a type, ignoring case, form one group. */
function groupByType(items: CatalogItem[]): CatalogItem[][] {
  const groups = new Map<string, CatalogItem[]>();
  for (const item of items) {
    const key = item.type.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

/** Fisher-Yates in-place shuffle. */
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Pick up to `n` items from the catalog, preferring one item per group
 * when there are multiple groups.
 */
export function sampleItems(catalog: Catalog, n = DRAFT_COUNT): CatalogItem[] {
  const totalItems = catalog.items.length;
  if (totalItems === 0) return [];

  const take = Math.min(n, totalItems);
  const groups = groupByType(catalog.items);

  if (groups.length === 1) {
    // Only one group — just shuffle and take.
    return shuffle(groups[0]).slice(0, take);
  }

  // Multiple groups: shuffle groups, then pick one item per group in rotation
  // until we have `take` items. This spreads picks across groups.
  const shuffledGroups = shuffle(groups.map((group) => shuffle(group)));

  const picked: CatalogItem[] = [];
  let round = 0;

  while (picked.length < take) {
    const group = shuffledGroups[round % shuffledGroups.length];
    const itemIdx = Math.floor(round / shuffledGroups.length);

    if (itemIdx < group.length) {
      picked.push(group[itemIdx]);
    }

    round++;

    // Safety: if we've exhausted all slots, break.
    if (round > totalItems + shuffledGroups.length) break;
  }

  return picked.slice(0, take);
}
