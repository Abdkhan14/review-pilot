"use client";

import { AdminPanel } from "@/components/admin/AdminPanel";
import { Button } from "@/components/ui/button";
import { useSaveQr } from "./useSaveQr";

type Props = {
  id: string;
  /** Formatted start date; null when this QR never had a trial. */
  startedOn: string | null;
  generations: { used: number; limit: number };
  handoffs: { used: number; limit: number };
};

function Count({ used, limit, unit }: { used: number; limit: number; unit: string }) {
  return (
    <p>
      <span className="font-mono text-2xl font-bold text-zinc-900">{used}</span>{" "}
      <span className="text-sm text-zinc-500">
        / {limit} {unit}
      </span>
    </p>
  );
}

export function TrialPanel({ id, startedOn, generations, handoffs }: Props) {
  const { save, saving } = useSaveQr(id);

  if (!startedOn) {
    return (
      <AdminPanel title="Trial">
        <p className="text-sm text-zinc-600">No trial on this QR.</p>
      </AdminPanel>
    );
  }

  return (
    <AdminPanel title="Trial">
      <p className="text-xs text-zinc-500">Started {startedOn}</p>
      <div className="flex gap-6">
        <Count {...generations} unit="gens" />
        <Count {...handoffs} unit="handoffs" />
      </div>
      <Button
        variant="outline"
        disabled={saving}
        onClick={() => save({ restartTrial: true }, "Trial restarted")}
      >
        {saving ? "Restarting…" : "Restart trial"}
      </Button>
    </AdminPanel>
  );
}
