import { db } from "@/lib/db";
import { listSettings } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

/** Do not prerender — settings change without a deploy. */
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const rows = await listSettings(db);

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-zinc-900">Settings</h1>
      <p className="text-sm text-zinc-600">
        Global limits. Takes effect on the next scan, no deploy. A QR&apos;s own override still wins.
      </p>
      {/* Keyed on the saved values so the form starts fresh after each save or reset. */}
      <SettingsForm key={JSON.stringify(rows)} rows={rows} />
    </main>
  );
}
