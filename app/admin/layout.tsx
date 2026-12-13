import { headers } from "next/headers";
import { Toaster } from "sonner";
import { layoutClass } from "@/app/tokens";
import { AdminNav } from "@/components/admin/AdminNav";
import { TelemetryContext } from "@/components/telemetry/TelemetryContext";
import { getSessionUser } from "@/lib/session";
import { userAttributes } from "@/lib/telemetry/attributes";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // The proxy has already checked the admin role; this only names the admin in Sentry.
  const user = await getSessionUser(await headers());

  return (
    <div className={layoutClass.column}>
      {user && <TelemetryContext user={user} attributes={userAttributes(user)} />}
      <AdminNav />
      {children}
      <Toaster position="bottom-right" />
    </div>
  );
}
