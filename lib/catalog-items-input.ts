import { z } from "zod";
import { CATALOG_LIMITS } from "./catalog-items";

const catalogItem = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "every item needs a name" })
    .max(CATALOG_LIMITS.name, { error: `item names can be at most ${CATALOG_LIMITS.name} characters` }),
  type: z
    .string()
    .trim()
    .max(CATALOG_LIMITS.type, { error: `item types can be at most ${CATALOG_LIMITS.type} characters` })
    .default(""),
  description: z
    .string()
    .trim()
    .max(CATALOG_LIMITS.description, {
      error: `item descriptions can be at most ${CATALOG_LIMITS.description} characters`,
    })
    .default(""),
});

/** Checks an item list sent by a client and encodes it the way a Business row stores it. */
export const catalogItemsInput = z
  .array(catalogItem, { error: "catalogItems must be a list of items" })
  .max(CATALOG_LIMITS.items, { error: `a shop can have at most ${CATALOG_LIMITS.items} items` })
  .transform((items) => JSON.stringify(items));
