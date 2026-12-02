"use client";

import { useState } from "react";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSaveQr } from "./useSaveQr";

type Props = {
  id: string;
  /** This QR's own daily cap; null uses the global setting. */
  dailyHandoffLimit: number | null;
  limitsDisabled: boolean;
  globalLimit: number;
};

export function LimitsPanel({ id, dailyHandoffLimit, limitsDisabled, globalLimit }: Props) {
  const { save, saving } = useSaveQr(id);
  const [limit, setLimit] = useState(dailyHandoffLimit?.toString() ?? "");
  const [disabled, setDisabled] = useState(limitsDisabled);
  const ownLimit = limit.trim() === "" ? null : Number(limit);
  const valid = ownLimit === null || (Number.isInteger(ownLimit) && ownLimit >= 0);

  return (
    <AdminPanel title="Limits">
      <label htmlFor="dailyHandoffLimit" className="text-sm font-medium text-zinc-900">
        Daily handoff limit
      </label>
      <div className="flex gap-2">
        <Input
          id="dailyHandoffLimit"
          type="number"
          min={0}
          step={1}
          value={limit}
          placeholder={`Global (${globalLimit})`}
          onChange={(e) => setLimit(e.target.value)}
        />
        <Button variant="outline" className="shrink-0" onClick={() => setLimit("")}>
          Use global ({globalLimit})
        </Button>
      </div>
      <p className="text-xs text-zinc-500">Overrides the global Assisted daily limit for this QR.</p>
      <label className="flex items-center justify-between gap-4 text-sm">
        <span>
          <span className="block font-medium text-zinc-900">Turn off the daily cap</span>
          <span className="block text-xs text-zinc-500">For partners you&apos;re testing with</span>
        </span>
        <input type="checkbox" checked={disabled} onChange={(e) => setDisabled(e.target.checked)} className="size-4" />
      </label>
      <Button
        variant="outline"
        disabled={!valid || saving}
        onClick={() => save({ dailyHandoffLimit: ownLimit, limitsDisabled: disabled }, "Limits saved")}
      >
        {saving ? "Saving…" : "Save limits"}
      </Button>
    </AdminPanel>
  );
}
