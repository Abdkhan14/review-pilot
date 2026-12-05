import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { findBySlug } from "@/lib/business-repo";
import { db } from "@/lib/db";
import { isTestScan } from "@/lib/test-scan";
import { buildWriteReviewUrl } from "@/lib/write-review-url";
import { todayCount, isDailyCapped, nextUtcMidnightMs, DAILY_HANDOFF_LIMIT } from "@/lib/handoff";
import { ScanDrafts } from "@/components/scan/ScanDrafts";
import { DailyCap } from "@/components/scan/DailyCap";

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
  const isTesting = await isTestScan(testing, await headers());
  const business = await findBySlug(db, slug);
  if (!business || business.ownerId) notFound();

  if (business.tier === "BASIC") {
    if (!business.writeReviewUrl) notFound();
    redirect(business.writeReviewUrl);
  }

  const googleUrl =
    business.writeReviewUrl ?? buildWriteReviewUrl(business.placeId);

  const handoffRow = await db.businessHandoff.findUnique({
    where: { businessId: business.id },
  });
  const now = new Date();
  const capped = !isTesting && isDailyCapped(todayCount(handoffRow, now));

  if (capped) {
    return (
      <main>
        <h1 className="pb-6 text-lg font-semibold">Reviews paused for today</h1>
        <DailyCap retryAtMs={nextUtcMidnightMs(now)} limit={DAILY_HANDOFF_LIMIT} />
      </main>
    );
  }

  return (
    <main>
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
