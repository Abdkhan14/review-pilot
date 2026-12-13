import { Toaster } from "sonner";
import { db } from "@/lib/db";
import { isLiveSubscription } from "@/lib/plan";
import { stripeCustomerIdOf } from "@/lib/stripe";
import { requireSignedIn } from "@/lib/session";
import { AppHeader } from "@/components/app/AppHeader";
import { ImpersonationBanner } from "@/components/app/ImpersonationBanner";
import { TelemetryContext } from "@/components/telemetry/TelemetryContext";
import { userAttributes } from "@/lib/telemetry/attributes";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSignedIn("/app");
  const [stripeCustomerId, qrs] = await Promise.all([
    stripeCustomerIdOf(db, user.id),
    db.business.findMany({ where: { ownerId: user.id }, select: { subscriptionStatus: true } }),
  ]);

  return (
    <div className="flex min-h-dvh flex-col">
      <TelemetryContext user={user} attributes={userAttributes(user)} />
      {user.impersonatedBy && <ImpersonationBanner userId={user.id} email={user.email} />}
      <AppHeader
        account={{
          name: user.name,
          email: user.email,
          hasPaid: stripeCustomerId !== null,
          qrCount: qrs.length,
          liveSubscriptionCount: qrs.filter((qr) => isLiveSubscription(qr.subscriptionStatus)).length,
        }}
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">{children}</main>
      <Toaster position="bottom-right" />
    </div>
  );
}
