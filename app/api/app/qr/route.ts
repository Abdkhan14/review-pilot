import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { createPaidQr, createTrialQr, listOwned, type CreateQrInput } from "@/lib/business-repo";
import { catalogItemsInput } from "@/lib/catalog-items-input";
import { fetchPlaceDetails } from "@/lib/places-details";
import { effectivePlan, type PaidPlan } from "@/lib/plan";
import { requireUser } from "@/lib/require-user";
import { getLimits } from "@/lib/settings";
import { checkoutForQr } from "@/lib/stripe";
import { reportError } from "@/lib/telemetry/errors";

const createSchema = z.object({
  placeId: z.string().min(1),
  notes: z.string().trim().max(4000).optional(),
  catalogItems: catalogItemsInput.optional(),
  plan: z.enum(["trial", "basic", "assisted"]),
  sessionToken: z.string().uuid().optional(),
});

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;

  const [rows, limits] = await Promise.all([listOwned(db, user.id), getLimits(db)]);
  return NextResponse.json({
    qrs: rows.map((qr) => ({
      id: qr.id,
      slug: qr.slug,
      name: qr.name,
      plan: effectivePlan(qr, limits),
    })),
  });
}

async function createTrial(input: CreateQrInput) {
  const qr = await createTrialQr(db, input);
  if (!qr) return NextResponse.json({ error: "trial_used" }, { status: 409 });
  return NextResponse.json({ id: qr.id, slug: qr.slug }, { status: 201 });
}

async function createPaid(input: CreateQrInput, plan: PaidPlan) {
  const qr = await createPaidQr(db, input);
  // The QR is saved either way; if Stripe fails the owner can retry checkout from its page.
  const checkoutUrl = await checkoutForQr(db, qr, plan).catch((err) => {
    reportError(err, "stripe", "checkout");
    return null;
  });
  return NextResponse.json({ id: qr.id, slug: qr.slug, checkoutUrl }, { status: 201 });
}

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const { placeId, notes, catalogItems, plan, sessionToken } = parsed.data;

  let snapshot;
  try {
    snapshot = await fetchPlaceDetails(placeId, sessionToken);
  } catch (err) {
    reportError(err, "places", "place details");
    return NextResponse.json({ error: "place_failed" }, { status: 502 });
  }

  const input: CreateQrInput = {
    ownerId: user.id,
    name: snapshot.name,
    placeId,
    customInstructions: notes || undefined,
    catalogItems,
    writeReviewUrl: snapshot.writeReviewUrl,
    details: JSON.stringify(snapshot),
    detailsFetchedAt: new Date(),
  };
  return plan === "trial" ? createTrial(input) : createPaid(input, plan);
}
