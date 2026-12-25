import { buildPrompt, anglesForPrimaryType, voiceInstruction, lengthInstruction } from "@/lib/prompt-builder";
import { generateDrafts, type DraftSlot, type DraftReview } from "@/lib/generate-drafts";
import { sampleItems, type Catalog, type CatalogItem } from "@/lib/catalog-items";
import { sampleRecipeTrio, type ReviewRecipe } from "@/lib/review-recipe";
import { applyTexture, applyTypo } from "@/lib/review-texture";
import { polishDraft } from "@/lib/review-polish";
import type { PlaceSnapshot } from "@/lib/place-snapshot";
import type { HumanizeContext } from "@/lib/humanize-prompt";

export type { DraftReview };

const DRAFT_IDS = ["a", "b", "c"] as const;
type DraftId = (typeof DRAFT_IDS)[number];

/** Build the DraftSlot array for generateDrafts alongside the matched recipes. */
export function buildSlots(
  snapshot: PlaceSnapshot,
  items: CatalogItem[],
  promptNotes: string | undefined,
): { slots: DraftSlot[]; recipes: ReviewRecipe[] } {
  const angles = anglesForPrimaryType(snapshot.primaryType);
  const recipes = sampleRecipeTrio(Math.random, snapshot.primaryType);

  const slots = DRAFT_IDS.map((id, i) => {
    const recipe = recipes[i];
    const assignedItem = items[i]?.name;
    const itemContext = items[i]?.description || undefined;
    const messages = buildPrompt({
      id: id as DraftId,
      snapshot,
      angle: angles[i],
      recipe,
      assignedItem,
      itemContext,
      customInstructions: promptNotes,
    });
    const edit: HumanizeContext = {
      shopName: snapshot.name,
      assignedItem,
      starIntent: 5,
      voiceInstruction: voiceInstruction(recipe.voice),
      lengthInstruction: lengthInstruction(recipe.length),
    };
    return { messages, edit };
  });

  return { slots, recipes };
}

/** Apply post-processing passes to a single generated draft. */
export function finishDraft(
  draft: DraftReview,
  recipe: ReviewRecipe,
  protectedStrings: string[],
): DraftReview {
  let text = polishDraft(draft.text, protectedStrings);
  if (recipe.texture !== "clean") text = applyTexture(text, recipe.texture);
  if (recipe.typo !== "clean") text = applyTypo(text, recipe.typo, protectedStrings);
  return text !== draft.text ? { ...draft, text } : draft;
}

/** Full pipeline: assign an item to each draft, generate, polish, return final reviews. */
export async function writeReviewDrafts(
  snapshot: PlaceSnapshot,
  catalog: Catalog,
): Promise<DraftReview[]> {
  const items = sampleItems(catalog);
  const { slots, recipes } = buildSlots(snapshot, items, catalog.prose || undefined);

  const drafts = await generateDrafts(slots);

  return drafts.map((draft, i) => {
    const recipe = recipes[i];
    const assignedItem = items[i]?.name;
    const protectedStrings = [snapshot.name, ...(assignedItem ? [assignedItem] : [])];
    return finishDraft(draft, recipe, protectedStrings);
  });
}
