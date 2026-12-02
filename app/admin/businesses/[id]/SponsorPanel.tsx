"use client";

import { AdminPanel } from "@/components/admin/AdminPanel";
import { SPONSORED_PLAN, type SponsoredPlan } from "@/lib/plan";
import { cn } from "@/lib/utils";
import { useSaveQr } from "./useSaveQr";

const OPTIONS: { value: SponsoredPlan | null; label: string; help: string }[] = [
  { value: null, label: "None", help: "Plan comes from payments and the trial." },
  { value: SPONSORED_PLAN.basic, label: "Basic", help: "Free Basic: scans go straight to Google." },
  { value: SPONSORED_PLAN.assisted, label: "Assisted", help: "Free Assisted: drafts with the daily cap." },
];

type Props = { id: string; sponsoredPlan: SponsoredPlan | null };

export function SponsorPanel({ id, sponsoredPlan }: Props) {
  const { save, saving } = useSaveQr(id);

  function choose(value: SponsoredPlan | null) {
    if (value === sponsoredPlan) return;
    void save({ sponsoredPlan: value }, value ? "Sponsored" : "Sponsorship removed");
  }

  return (
    <AdminPanel title="Sponsor">
      <fieldset className="flex flex-col gap-2" disabled={saving}>
        <legend className="sr-only">Sponsored plan</legend>
        {OPTIONS.map((option) => (
          <label
            key={option.label}
            className={cn(
              "flex cursor-pointer gap-3 rounded-lg border p-3.5",
              option.value === sponsoredPlan ? "border-zinc-900 ring-1 ring-zinc-900" : "border-zinc-200",
            )}
          >
            <input
              type="radio"
              name="sponsoredPlan"
              className="mt-1"
              checked={option.value === sponsoredPlan}
              onChange={() => choose(option.value)}
            />
            <span>
              <span className="block font-semibold text-zinc-900">{option.label}</span>
              <span className="block text-sm text-zinc-600">{option.help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-xs text-zinc-500">Limits still apply. Doesn&apos;t touch Stripe.</p>
    </AdminPanel>
  );
}
