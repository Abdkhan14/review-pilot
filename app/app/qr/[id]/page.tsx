import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { BackLink } from "@/components/app/BackLink";
import { PlanBadge } from "@/components/app/PlanBadge";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { findOwned } from "@/lib/business-repo";
import { shopCatalog } from "@/lib/catalog-items";
import { encodeQrSvg } from "@/lib/encode-qr";
import { todayCount } from "@/lib/handoff";
import { snapshotFromBusiness } from "@/lib/place-snapshot";
import {
  PLAN_PRICES,
  SPONSORED_PLAN_NAMES,
  effectivePlan,
  isLiveSubscription,
  isPaidPlan,
  planCardState,
  trialRemaining,
  writesDrafts,
  type PlanFields,
} from "@/lib/plan";
import { shortDate } from "@/lib/format";
import { buildQrUrl } from "@/lib/scan-url";
import { requireSignedIn } from "@/lib/session";
import { stripeCustomerIdOf } from "@/lib/stripe";
import { getLimits, handoffCap, type AppLimits } from "@/lib/settings";
import { BillingHistory, BillingHistoryLoading } from "./BillingHistory";
import { CheckoutStatus, type CheckoutReturn } from "./CheckoutStatus";
import { DeleteQr } from "./DeleteQr";
import { GoogleInfoRefresh } from "./GoogleInfoRefresh";
import { HandoffsToday } from "./HandoffsToday";
import { InactivePanel } from "./InactivePanel";
import { Panel } from "./Panel";
import { PlanCard } from "./PlanCard";
import { QrBlock } from "./QrBlock";
import { ShopNotesCard } from "./ShopNotesCard";

/** Do not prerender — the plan and counts change on every scan. */
export const dynamic = "force-dynamic";

function inactiveReason(qr: PlanFields, limits: AppLimits): string {
  if (!qr.trialStartedAt) return "This QR has no plan yet.";
  const left = trialRemaining(qr, limits);
  return left.handoffs === 0
    ? `Your trial ended after ${limits["trial.handoffLimit"]} handoffs.`
    : `Your trial ended after ${limits["trial.generationLimit"]} generations.`;
}

function deleteConsequences(qr: PlanFields): string[] {
  const lines: string[] = [];
  if (isLiveSubscription(qr.subscriptionStatus)) lines.push("Assisted is cancelled now, with no refund.");
  if (qr.basicPaidAt) lines.push(`Basic (${PLAN_PRICES.basic.price}) is not refunded.`);
  else if (qr.trialStartedAt) lines.push("Your trial isn't given back.");
  lines.push("Printed stickers will show “not found”.");
  return lines;
}

const CHECKOUT_RETURNS: readonly CheckoutReturn[] = ["success", "cancelled", "failed"];

export default async function QrDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ checkout?: string; plan?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const checkout = CHECKOUT_RETURNS.find((value) => value === query.checkout);
  const user = await requireSignedIn(`/app/qr/${id}`);
  const qr = await findOwned(db, id, user.id);
  if (!qr) notFound();

  const [limits, stripeCustomerId] = await Promise.all([getLimits(db), stripeCustomerIdOf(db, user.id)]);
  const plan = effectivePlan(qr, limits);
  const catalog = shopCatalog(qr);
  const detailsFetchedAt = qr.detailsFetchedAt?.toISOString() ?? null;
  const scanUrl = buildQrUrl(process.env.APP_URL ?? "", qr.slug);
  const svg = plan === "inactive" ? null : await encodeQrSvg(scanUrl);

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      {checkout && (
        <CheckoutStatus
          qrId={qr.id}
          checkout={checkout}
          plan={isPaidPlan(query.plan) ? query.plan : null}
          qrInactive={plan === "inactive"}
        />
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">{qr.name}</h1>
            <PlanBadge plan={plan} />
          </div>
          <p className="mt-1.5 text-zinc-600">{snapshotFromBusiness(qr).address}</p>
        </div>
        <Button asChild variant="outline" size="lg" className="self-start sm:self-auto">
          <a href={`/q/${qr.slug}?testing=true`} target="_blank" rel="noreferrer">
            <ExternalLink className="mr-2 size-4" aria-hidden />
            Test scan
          </a>
        </Button>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[20rem_1fr]">
        {svg ? (
          <QrBlock id={qr.id} slug={qr.slug} scanUrl={scanUrl} svg={svg} />
        ) : (
          <InactivePanel qrId={qr.id} reason={inactiveReason(qr, limits)} />
        )}
        <div className="flex flex-col gap-6">
          <PlanCard
            qr={qr}
            state={planCardState(qr, limits)}
            billing={{
              basicPaidOn: qr.basicPaidAt && shortDate(qr.basicPaidAt),
              periodEndsOn: qr.currentPeriodEnd && shortDate(qr.currentPeriodEnd),
              sponsoredPlan: SPONSORED_PLAN_NAMES[qr.sponsoredPlan ?? ""] ?? null,
            }}
            trial={{
              started: qr.trialStartedAt !== null,
              generationsUsed: qr.trialGenerations,
              generationLimit: limits["trial.generationLimit"],
              handoffsUsed: qr.trialHandoffs,
              handoffLimit: limits["trial.handoffLimit"],
            }}
          />
          {plan === "assisted" && (
            <HandoffsToday count={todayCount(qr.handoff, new Date())} cap={handoffCap(qr, limits)} />
          )}
          <Suspense fallback={<BillingHistoryLoading />}>
            <BillingHistory customerId={stripeCustomerId} businessId={qr.id} />
          </Suspense>
          {writesDrafts(plan) ? (
            <ShopNotesCard
              id={qr.id}
              initialNotes={catalog.prose}
              initialItems={catalog.items}
              detailsFetchedAt={detailsFetchedAt}
            />
          ) : (
            <Panel title="Google info">
              <GoogleInfoRefresh id={qr.id} detailsFetchedAt={detailsFetchedAt} />
            </Panel>
          )}
          <DeleteQr
            id={qr.id}
            name={qr.name}
            consequences={deleteConsequences(qr)}
          />
        </div>
      </div>
    </div>
  );
}
