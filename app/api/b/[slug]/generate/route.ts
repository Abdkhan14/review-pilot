import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { findBySlug } from "@/lib/business-repo";
import { parseCatalog } from "@/lib/catalog-items";
import { db } from "@/lib/db";
import { ipFromHeaders, rateLimitKey, checkRateLimit } from "@/lib/rate-limit";
import { todayCount, isDailyCapped, nextUtcMidnightMs } from "@/lib/handoff";
import { snapshotFromBusiness } from "@/lib/place-snapshot";
import { writeReviewDrafts } from "@/lib/review-drafts";
import { GenerationError } from "@/lib/generate-drafts";
import { reportError } from "@/lib/telemetry/errors";
import { bindBusiness, bindScan } from "@/lib/telemetry/context";
import { trackGeneration } from "@/lib/telemetry/events";

export const POST = trackGeneration(async (
  req: NextRequest,
  ctx: { params: Promise<{ slug: string }> },
) => {
  const { slug } = await ctx.params;

  const business = await findBySlug(db, slug);
  if (!business || business.ownerId) return new NextResponse(null, { status: 404 });
  const isTesting = req.nextUrl.searchParams.get("testing") === "true";
  bindBusiness(business);
  bindScan("b", isTesting, req.headers);
  if (business.tier === "BASIC") return new NextResponse(null, { status: 403 });

  const ip = ipFromHeaders(req.headers);
  if (!checkRateLimit(rateLimitKey(ip, slug))) {
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  }

  if (!isTesting) {
    const handoffRow = await db.businessHandoff.findUnique({
      where: { businessId: business.id },
    });
    const now = new Date();
    if (isDailyCapped(todayCount(handoffRow, now))) {
      return NextResponse.json(
        { error: "daily_cap", retryAt: nextUtcMidnightMs(now) },
        { status: 409 },
      );
    }
  }

  const snapshot = snapshotFromBusiness(business);

  try {
    const reviews = await writeReviewDrafts(snapshot, parseCatalog(business.customInstructions ?? ""));
    return NextResponse.json({ reviews, writeReviewUrl: business.writeReviewUrl });
  } catch (err) {
    if (err instanceof GenerationError) {
      reportError(err, "openai", "generation");
      return NextResponse.json({ error: "generation failed" }, { status: 500 });
    }
    throw err;
  }
});
