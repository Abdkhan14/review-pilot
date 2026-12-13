import "server-only";
import { NextRequest, NextResponse } from "next/server";
import type { Business } from "@prisma/client";
import { parseCatalog } from "@/lib/catalog-items";
import { db } from "@/lib/db";
import { findOwnedBySlug } from "@/lib/business-repo";
import { GenerationError } from "@/lib/generate-drafts";
import { nextUtcMidnightMs, todayCount } from "@/lib/handoff";
import { snapshotFromBusiness } from "@/lib/place-snapshot";
import { canTestScan, effectivePlan, scanOutcome, trialRemaining, type Plan } from "@/lib/plan";
import { checkRateLimit, ipFromHeaders, rateLimitKey } from "@/lib/rate-limit";
import { writeReviewDrafts } from "@/lib/review-drafts";
import { getSessionUser } from "@/lib/session";
import { getLimits, handoffCap, type AppLimits } from "@/lib/settings";
import { reserveTrialGeneration, releaseTrialGeneration } from "@/lib/usage";
import { buildWriteReviewUrl } from "@/lib/write-review-url";
import { bindBusiness, bindScan } from "@/lib/telemetry/context";
import { reportError } from "@/lib/telemetry/errors";
import { trackGeneration } from "@/lib/telemetry/events";

type OwnedQr = NonNullable<Awaited<ReturnType<typeof findOwnedBySlug>>>;

/** A test scan by the QR's owner or an admin: nothing is counted and limits are skipped. */
async function isTestScan(req: NextRequest, qr: OwnedQr): Promise<boolean> {
  const wantsTest = req.nextUrl.searchParams.get("testing") === "true";
  return wantsTest && canTestScan(await getSessionUser(req.headers), qr);
}

/** Whether this scan may get drafts, and if so whether it uses up a trial generation. */
function admit(qr: OwnedQr, limits: AppLimits, plan: Plan, isTest: boolean) {
  if (isTest) return { countsTrial: false };

  const now = new Date();
  const outcome = scanOutcome(plan, todayCount(qr.handoff, now), handoffCap(qr, limits));
  if (outcome === "daily_cap") {
    return NextResponse.json({ error: "daily_cap", retryAt: nextUtcMidnightMs(now) }, { status: 409 });
  }
  if (outcome !== "drafts") return new NextResponse(null, { status: 403 });
  return { countsTrial: plan === "trial" };
}

async function writeDrafts(qr: Business) {
  const reviews = await writeReviewDrafts(snapshotFromBusiness(qr), parseCatalog(qr.customInstructions ?? ""));
  return { reviews, writeReviewUrl: qr.writeReviewUrl ?? buildWriteReviewUrl(qr.placeId) };
}

export const POST = trackGeneration(async (req: NextRequest, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const qr = await findOwnedBySlug(db, slug);
  if (!qr) return new NextResponse(null, { status: 404 });

  const limits = await getLimits(db);
  const plan = effectivePlan(qr, limits);
  const isTest = await isTestScan(req, qr);
  bindBusiness(qr, plan);
  bindScan("q", isTest, req.headers);

  if (!checkRateLimit(rateLimitKey(ipFromHeaders(req.headers), `q:${slug}`))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const admission = admit(qr, limits, plan, isTest);
  if (admission instanceof NextResponse) return admission;

  // Two scans can both pass the plan check; the reservation is what enforces the limit.
  const reserved =
    admission.countsTrial &&
    (await reserveTrialGeneration(db, qr.id, limits["trial.generationLimit"]));
  if (admission.countsTrial && !reserved) return new NextResponse(null, { status: 403 });

  try {
    const drafts = await writeDrafts(qr);
    if (!reserved) return NextResponse.json(drafts);
    const left = trialRemaining({ ...qr, trialGenerations: qr.trialGenerations + 1 }, limits);
    return NextResponse.json({ ...drafts, triesLeft: left.generations });
  } catch (err) {
    if (reserved) await releaseTrialGeneration(db, qr.id);
    if (err instanceof GenerationError) {
      reportError(err, "openai", "generation");
      return NextResponse.json({ error: "generation_failed" }, { status: 500 });
    }
    throw err;
  }
});
