import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/app/BackLink";
import { qrSummary } from "@/components/app/qr-summary";
import { db } from "@/lib/db";
import { canLogInAs, findUserDetail, isBanned } from "@/lib/admin-users";
import { listOwned } from "@/lib/business-repo";
import { shortDate } from "@/lib/format";
import { effectivePlan, isLiveSubscription } from "@/lib/plan";
import { getSessionUser } from "@/lib/session";
import { getLimits } from "@/lib/settings";
import { stripeDashboardUrl } from "@/lib/stripe";
import { BanNotice } from "./BanNotice";
import { UserActions } from "./UserActions";
import { UserFacts } from "./UserFacts";
import { UserQrList } from "./UserQrList";

/** Do not prerender — sessions, bans and plans change after deploy. */
export const dynamic = "force-dynamic";

const PROVIDER_NAMES: Record<string, string> = { google: "Google" };

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await findUserDetail(db, id);
  if (!user) notFound();
  const [qrs, limits, me] = await Promise.all([
    listOwned(db, user.id),
    getLimits(db),
    getSessionUser(await headers()),
  ]);
  const banned = isBanned(user, new Date());

  const providers = user.accounts.map(({ providerId }) => PROVIDER_NAMES[providerId] ?? providerId);
  const subtitle = [user.name, ...providers, `joined ${shortDate(user.createdAt)}`].join(" · ");

  return (
    <main className="flex flex-col gap-5">
      <BackLink href="/admin/users" label="Users" />
      <div>
        <h1 className="text-xl font-semibold text-zinc-900">{user.email}</h1>
        <p className="mt-1 text-sm text-zinc-600">{subtitle}</p>
      </div>
      {banned && <BanNotice reason={user.banReason} until={user.banExpires && shortDate(user.banExpires)} />}
      <UserFacts
        role={user.role}
        trialUsedOn={user.trialUsedAt && shortDate(user.trialUsedAt)}
        stripeCustomer={
          user.stripeCustomerId
            ? { id: user.stripeCustomerId, url: stripeDashboardUrl(`customers/${user.stripeCustomerId}`) }
            : null
        }
        sessionUserAgents={user.sessions.map((session) => session.userAgent)}
      />
      <UserActions
        user={{ id: user.id, email: user.email, firstName: user.name.split(" ")[0] }}
        banned={banned}
        canLogInAs={canLogInAs({ banned, role: user.role })}
        isYou={user.id === me?.id}
        deletion={{
          qrCount: qrs.length,
          liveSubscriptionCount: qrs.filter((qr) => isLiveSubscription(qr.subscriptionStatus)).length,
        }}
      />
      <UserQrList
        qrs={qrs.map((qr) => {
          const summary = qrSummary(qr, limits);
          return {
            id: qr.id,
            name: qr.name,
            status: summary.status,
            warning: summary.emphasis === "warning",
            plan: effectivePlan(qr, limits),
          };
        })}
      />
    </main>
  );
}
