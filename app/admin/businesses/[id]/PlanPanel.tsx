import type { Business } from "@prisma/client";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { Fact } from "@/components/admin/Fact";
import { PlanBadge } from "@/components/app/PlanBadge";
import { shortDate } from "@/lib/format";
import { SPONSORED_PLAN_NAMES, effectivePlan, isLiveSubscription, planReason } from "@/lib/plan";
import type { AppLimits } from "@/lib/settings";
import { stripeDashboardUrl } from "@/lib/stripe";
import { CancelNowButton } from "./CancelNowButton";

type Props = { qr: Business; limits: AppLimits };

function Subscription({ qr }: { qr: Business }) {
  if (!qr.stripeSubscriptionId) return "none";
  return (
    <>
      <a
        href={stripeDashboardUrl(`subscriptions/${qr.stripeSubscriptionId}`)}
        target="_blank"
        rel="noreferrer"
        className="font-mono hover:underline"
      >
        {qr.stripeSubscriptionId} ↗
      </a>{" "}
      · {qr.subscriptionStatus}
    </>
  );
}

function periodEnd(qr: Business): string {
  if (!qr.currentPeriodEnd || !isLiveSubscription(qr.subscriptionStatus)) return "—";
  return `${shortDate(qr.currentPeriodEnd)} · ${qr.cancelAtPeriodEnd ? "ends" : "renews"}`;
}

export function PlanPanel({ qr, limits }: Props) {
  return (
    <AdminPanel title="Plan" aside={<PlanBadge plan={effectivePlan(qr, limits)} />}>
      <dl>
        <Fact label="Why">{planReason(qr, limits)}</Fact>
        <Fact label="Subscription">
          <Subscription qr={qr} />
        </Fact>
        <Fact label="Period ends">{periodEnd(qr)}</Fact>
        <Fact label="Basic paid">{qr.basicPaidAt ? shortDate(qr.basicPaidAt) : "no"}</Fact>
        <Fact label="Sponsored">{SPONSORED_PLAN_NAMES[qr.sponsoredPlan ?? ""] ?? "none"}</Fact>
      </dl>
      {isLiveSubscription(qr.subscriptionStatus) && (
        <CancelNowButton
          qrId={qr.id}
          planAfterwards={effectivePlan({ ...qr, subscriptionStatus: "canceled" }, limits)}
        />
      )}
    </AdminPanel>
  );
}
