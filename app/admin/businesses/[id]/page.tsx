import { notFound } from "next/navigation";
import type { Business } from "@prisma/client";
import { BackLink } from "@/components/app/BackLink";
import { canLogInAs, findOwnerSummary } from "@/lib/admin-users";
import { findById } from "@/lib/business-repo";
import { shopCatalog } from "@/lib/catalog-items";
import { db } from "@/lib/db";
import { encodeQrSvg } from "@/lib/encode-qr";
import { shortDate } from "@/lib/format";
import { DAILY_HANDOFF_LIMIT, todayCount } from "@/lib/handoff";
import { effectivePlan, writesDrafts, type SponsoredPlan } from "@/lib/plan";
import { scanUrlFor } from "@/lib/scan-url";
import { getLimits, handoffCap, type AppLimits } from "@/lib/settings";
import EditBusinessForm from "./EditBusinessForm";
import QrPanel from "./QrPanel";
import HandoffPanel from "./HandoffPanel";
import DeleteBusinessButton from "./DeleteBusinessButton";
import { LimitsPanel } from "./LimitsPanel";
import { OwnerPanel } from "./OwnerPanel";
import { PlanPanel } from "./PlanPanel";
import { SponsorPanel } from "./SponsorPanel";
import { TrialPanel } from "./TrialPanel";

/** Do not prerender — business rows change after deploy. */
export const dynamic = "force-dynamic";

type Owner = NonNullable<Awaited<ReturnType<typeof findOwnerSummary>>>;

function OwnedQrPanels({ qr, owner, limits }: { qr: Business; owner: Owner | null; limits: AppLimits }) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      {owner && <OwnerPanel owner={owner} canLogInAs={canLogInAs(owner)} />}
      <PlanPanel qr={qr} limits={limits} />
      <SponsorPanel id={qr.id} sponsoredPlan={qr.sponsoredPlan as SponsoredPlan | null} />
      <TrialPanel
        id={qr.id}
        startedOn={qr.trialStartedAt && shortDate(qr.trialStartedAt)}
        generations={{ used: qr.trialGenerations, limit: limits["trial.generationLimit"] }}
        handoffs={{ used: qr.trialHandoffs, limit: limits["trial.handoffLimit"] }}
      />
      <LimitsPanel
        id={qr.id}
        dailyHandoffLimit={qr.dailyHandoffLimit}
        limitsDisabled={qr.limitsDisabled}
        globalLimit={limits["assisted.dailyHandoffLimit"]}
      />
    </div>
  );
}

export default async function EditBusinessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const business = await findById(db, id);
  if (!business) notFound();

  const scanUrl = scanUrlFor(process.env.APP_URL ?? "", business);
  const owned = business.ownerId !== null;
  const catalog = shopCatalog(business);

  const [svg, handoffRow, limits, owner] = await Promise.all([
    encodeQrSvg(scanUrl),
    db.businessHandoff.findUnique({ where: { businessId: business.id } }),
    getLimits(db),
    business.ownerId ? findOwnerSummary(db, business.ownerId) : null,
  ]);

  const handoffCount = todayCount(handoffRow, new Date());

  return (
    <main>
      {owner && <BackLink href={`/admin/users/${owner.id}`} label={owner.email} />}
      <h1 className="text-xl font-semibold">{owned ? business.name : "Edit business"}</h1>
      <a
        href={`${scanUrl}?testing=true`}
        className="text-sm text-zinc-500 underline"
        target="_blank"
        rel="noreferrer"
      >
        Test this scan ↗
      </a>
      {owned && <OwnedQrPanels qr={business} owner={owner} limits={limits} />}
      <EditBusinessForm
        id={business.id}
        name={business.name}
        slug={business.slug}
        scanUrl={scanUrl}
        initialTier={owned ? null : (business.tier as "BASIC" | "SAAS")}
        planWritesDrafts={owned && writesDrafts(effectivePlan(business, limits))}
        initialNotes={catalog.prose}
        initialItems={catalog.items}
      />
      <HandoffPanel
        businessId={business.id}
        initialCount={handoffCount}
        cap={owned ? handoffCap(business, limits) : DAILY_HANDOFF_LIMIT}
      />
      <QrPanel id={business.id} slug={business.slug} svg={svg} />
      <DeleteBusinessButton id={business.id} />
    </main>
  );
}
