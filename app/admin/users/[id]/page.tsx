import { notFound } from "next/navigation";
import { BackLink } from "@/components/app/BackLink";
import { qrSummary } from "@/components/app/qr-summary";
import { db } from "@/lib/db";
import { findUserDetail } from "@/lib/admin-users";
import { listOwned } from "@/lib/business-repo";
import { shortDate } from "@/lib/format";
import { effectivePlan } from "@/lib/plan";
import { getLimits } from "@/lib/settings";
import { stripeDashboardUrl } from "@/lib/stripe";
import { UserFacts } from "./UserFacts";
import { UserQrList } from "./UserQrList";

/** Do not prerender — sessions, bans and plans change after deploy. */
export const dynamic = "force-dynamic";

const PROVIDER_NAMES: Record<string, string> = { google: "Google" };

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await findUserDetail(db, id);
  if (!user) notFound();
  const [qrs, limits] = await Promise.all([listOwned(db, user.id), getLimits(db)]);

  const providers = user.accounts.map(({ providerId }) => PROVIDER_NAMES[providerId] ?? providerId);
  const subtitle = [user.name, ...providers, `joined ${shortDate(user.createdAt)}`].join(" · ");

  return (
    <main className="flex flex-col gap-5">
      <BackLink href="/admin/users" label="Users" />
      <div>
        <h1 className="text-xl font-semibold text-zinc-900">{user.email}</h1>
        <p className="mt-1 text-sm text-zinc-600">{subtitle}</p>
      </div>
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
