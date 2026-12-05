import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { findBySlug } from "@/lib/business-repo";
import { db } from "@/lib/db";
import { buildWriteReviewUrl } from "@/lib/write-review-url";
import { todayCount, isDailyCapped, nextUtcMidnightMs, DAILY_HANDOFF_LIMIT } from "@/lib/handoff";
import { ScanDrafts } from "@/components/scan/ScanDrafts";
import { DailyCap } from "@/components/scan/DailyCap";
import { TelemetryContext } from "@/components/telemetry/TelemetryContext";
import { businessAttributes, scanAttributes } from "@/lib/telemetry/attributes";
import { bindBusiness, bindScan } from "@/lib/telemetry/context";
import { recordScan } from "@/lib/telemetry/events";

/** Do not prerender — slug lookup must run against Turso on each scan. */
export const dynamic = "force-dynamic";

export default async function ScanPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ testing?: string }>;
}) {
  const { slug } = await params;
  const { testing } = await searchParams;
  const isTesting = testing === "true";
  const business = await findBySlug(db, slug);
  if (!business || business.ownerId) notFound();
  bindBusiness(business);
  bindScan("b", isTesting, await headers());

  if (business.tier === "BASIC") {
    if (!business.writeReviewUrl) notFound();
    recordScan("google");
    redirect(business.writeReviewUrl);
  }

  const googleUrl =
    business.writeReviewUrl ?? buildWriteReviewUrl(business.placeId);

  const handoffRow = await db.businessHandoff.findUnique({
    where: { businessId: business.id },
  });
  const now = new Date();
  const capped = !isTesting && isDailyCapped(todayCount(handoffRow, now));
  recordScan(isTesting ? "test" : capped ? "daily_cap" : "drafts");
  const telemetry = <TelemetryContext attributes={{ ...businessAttributes(business), ...scanAttributes("b", isTesting) }} />;

  if (capped) {
    return (
      <main>
        {telemetry}
        <h1 className="pb-6 text-lg font-semibold">Reviews paused for today</h1>
        <DailyCap retryAtMs={nextUtcMidnightMs(now)} limit={DAILY_HANDOFF_LIMIT} />
      </main>
    );
  }

  return (
    <main>
      {telemetry}
      <h1 className="pb-6 text-lg font-semibold">
        Pick a review to share
      </h1>
      <ScanDrafts
        apiBase={`/api/b/${encodeURIComponent(slug)}/generate`}
        handoffUrl={`/api/b/${encodeURIComponent(slug)}/handoff`}
        writeReviewUrl={googleUrl}
        testing={isTesting}
      />
    </main>
  );
}
