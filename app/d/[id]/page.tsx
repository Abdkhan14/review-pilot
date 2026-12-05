import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getLimits } from "@/lib/settings";
import { isNewLandingEnabled } from "@/lib/flags";
import { headers } from "next/headers";
import { findSession } from "@/lib/demo-repo";
import { isExpired, triesLeft } from "@/lib/demo";
import { buildWriteReviewUrl } from "@/lib/write-review-url";
import { DemoScan } from "@/components/demo/DemoScan";
import { ExpiredDemo } from "@/components/demo/ExpiredDemo";
import { UsedUpDemo } from "@/components/demo/UsedUpDemo";
import { TelemetryContext } from "@/components/telemetry/TelemetryContext";
import { demoAttributes, scanAttributes } from "@/lib/telemetry/attributes";
import { bindDemo, bindScan } from "@/lib/telemetry/context";
import { recordScan } from "@/lib/telemetry/events";

export const dynamic = "force-dynamic";

export default async function DemoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  const requestHeaders = await headers();
  if (!(await isNewLandingEnabled(requestHeaders))) {
    notFound();
  }

  const { id } = await params;
  const { plan } = await searchParams;

  const session = await findSession(db, id);
  if (!session) notFound();

  const { place } = session;
  const writeReviewUrl = place.writeReviewUrl ?? buildWriteReviewUrl(place.placeId);
  const now = new Date();
  bindDemo(session);
  bindScan("demo", false, requestHeaders);
  const telemetry = <TelemetryContext attributes={{ ...demoAttributes(session), ...scanAttributes("demo", false) }} />;

  if (isExpired(session, now) || place.blocked) {
    recordScan("inactive");
    return (
      <main className="px-4 py-10">
        {telemetry}
        <h1 className="pb-6 text-lg font-semibold">Demo expired</h1>
        <ExpiredDemo shopName={place.name} />
      </main>
    );
  }

  if (plan === "basic") {
    recordScan("google");
    redirect(writeReviewUrl);
  }

  const limits = await getLimits(db);
  const left = triesLeft(place, limits);

  if (left === 0) {
    // A used-up demo shows no drafts, like an inactive QR.
    recordScan("inactive");
    return (
      <main className="px-4 py-10">
        {telemetry}
        <h1 className="pb-6 text-lg font-semibold">{place.name}</h1>
        <UsedUpDemo shopName={place.name} />
      </main>
    );
  }

  recordScan("drafts");
  return (
    <>
      {telemetry}
      <DemoScan
        demoId={id}
        shopName={place.name}
        initialTriesLeft={left}
        writeReviewUrl={writeReviewUrl}
      />
    </>
  );
}
