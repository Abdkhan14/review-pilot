import { z } from "zod";
import type { UpdateBusinessInput } from "./business-repo";
import { catalogItemsInput } from "./catalog-items-input";
import { SPONSORED_PLAN } from "./plan";

export type UpdateParseResult =
  | { ok: true; input: UpdateBusinessInput }
  | { ok: false; error: string };

/** Fields only QRs with an owner have; old businesses use a tier instead. */
const OWNED_QR_FIELDS = ["sponsoredPlan", "dailyHandoffLimit", "limitsDisabled", "restartTrial"] as const;

const emptyToNull = (notes: string | null | undefined) =>
  typeof notes === "string" ? notes.trim() || null : notes;

/** Name, slug and placeId aren't in the schema, so they're dropped even if the client sends them. */
const updateSchema = z.object({
  tier: z.enum(["BASIC", "SAAS"], { error: 'tier must be "BASIC" or "SAAS"' }).optional(),
  customInstructions: z.string().nullable().optional().transform(emptyToNull),
  catalogItems: catalogItemsInput.optional(),
  sponsoredPlan: z
    .enum([SPONSORED_PLAN.basic, SPONSORED_PLAN.assisted], { error: 'sponsoredPlan must be "BASIC", "ASSISTED" or null' })
    .nullable()
    .optional(),
  dailyHandoffLimit: z
    .int({ error: "dailyHandoffLimit must be a whole number" })
    .min(0, { error: "dailyHandoffLimit can't be negative" })
    .nullable()
    .optional(),
  limitsDisabled: z.boolean({ error: "limitsDisabled must be true or false" }).optional(),
  restartTrial: z.literal(true, { error: "restartTrial must be true" }).optional(),
});

/** Validates a raw JSON body into UpdateBusinessInput. */
export function parseUpdateBusinessInput(body: unknown): UpdateParseResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "body must be a JSON object" };
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const input = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined),
  ) as UpdateBusinessInput;
  if (Object.keys(input).length === 0) return { ok: false, error: "nothing to update" };
  return { ok: true, input };
}

/** Why `input` can't be applied to this business, or null when it can. */
export function ownershipMismatch(business: { ownerId: string | null }, input: UpdateBusinessInput): string | null {
  if (business.ownerId) return input.tier ? "owned QRs have no tier" : null;
  return OWNED_QR_FIELDS.some((field) => input[field] !== undefined)
    ? "only owned QRs have plans and limits"
    : null;
}
