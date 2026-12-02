import Link from "next/link";
import { PlanBadge } from "@/components/app/PlanBadge";
import type { Plan } from "@/lib/plan";
import { cn } from "@/lib/utils";

export type UserQrRow = {
  id: string;
  name: string;
  status: string;
  warning: boolean;
  plan: Plan;
};

export function UserQrList({ qrs }: { qrs: UserQrRow[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-zinc-900">QR codes ({qrs.length})</h2>
      {qrs.length === 0 ? (
        <p className="text-sm text-zinc-600">No QR codes.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {qrs.map((qr) => (
            <li key={qr.id}>
              <Link
                href={`/admin/businesses/${qr.id}`}
                className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 bg-white p-4 transition-colors hover:bg-zinc-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-zinc-900">{qr.name}</p>
                  <p className={cn("mt-0.5 text-sm", qr.warning ? "text-amber-700" : "text-zinc-600")}>{qr.status}</p>
                </div>
                <PlanBadge plan={qr.plan} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
