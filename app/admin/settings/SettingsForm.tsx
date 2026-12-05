"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSaveSettings } from "@/hooks/useSaveSettings";
import type { LimitKey, SettingRow } from "@/lib/settings";

const GROUPS: { title: string; fields: { key: LimitKey; label: string }[] }[] = [
  { title: "Assisted", fields: [{ key: "assisted.dailyHandoffLimit", label: "Handoffs per QR per day" }] },
  {
    title: "Trial",
    fields: [
      { key: "trial.generationLimit", label: "Generations per QR" },
      { key: "trial.handoffLimit", label: "Handoffs per QR" },
    ],
  },
  {
    title: "Demo",
    fields: [
      { key: "demo.generationsPerPlace", label: "Generations per shop, ever" },
      { key: "demo.createsPerIpPerDay", label: "Demo QRs per visitor per day" },
      { key: "demo.dailyGenerations", label: "Site-wide generations per day" },
    ],
  },
];

function isValidLimit(text: string): boolean {
  return /^\d+$/.test(text.trim());
}

type FieldProps = {
  label: string;
  row: SettingRow;
  text: string;
  disabled: boolean;
  onChange: (text: string) => void;
  onReset: () => void;
};

function SettingField({ label, row, text, disabled, onChange, onReset }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={row.key} className="text-sm font-medium text-zinc-900">
          {label}
        </label>
        {row.changed && (
          <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">
            Changed
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          id={row.key}
          type="number"
          min={0}
          step={1}
          value={text}
          aria-invalid={!isValidLimit(text)}
          onChange={(e) => onChange(e.target.value)}
        />
        {row.changed && (
          <Button variant="outline" className="shrink-0" disabled={disabled} onClick={onReset}>
            Reset to {row.defaultValue}
          </Button>
        )}
      </div>
      <p className="font-mono text-xs text-zinc-500">
        {row.key} · default {row.defaultValue}
      </p>
    </div>
  );
}

/** Edits every global limit; Save sends only the ones that changed. */
export function SettingsForm({ rows }: { rows: SettingRow[] }) {
  const router = useRouter();
  const { saveSettings, saving } = useSaveSettings();
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const [texts, setTexts] = useState(() => new Map(rows.map((row) => [row.key, String(row.value)])));

  const edited = rows.filter((row) => texts.get(row.key)?.trim() !== String(row.value));
  const valid = edited.every((row) => isValidLimit(texts.get(row.key) ?? ""));

  async function save(changes: Partial<Record<LimitKey, number | null>>, success: string) {
    if (!(await saveSettings(changes))) {
      toast.error("Couldn't save settings. Try again.");
      return;
    }
    toast.success(success);
    router.refresh();
  }

  function saveEdited() {
    const changes = Object.fromEntries(edited.map((row) => [row.key, Number(texts.get(row.key))]));
    void save(changes, "Settings saved");
  }

  return (
    <div className="flex flex-col gap-4">
      {GROUPS.map((group) => (
        <section key={group.title} className="flex flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-4">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-600">{group.title}</h2>
          {group.fields.map(({ key, label }) => (
            <SettingField
              key={key}
              label={label}
              row={byKey.get(key)!}
              text={texts.get(key) ?? ""}
              disabled={saving}
              onChange={(text) => setTexts(new Map(texts).set(key, text))}
              onReset={() => save({ [key]: null }, `${label} reset`)}
            />
          ))}
        </section>
      ))}
      <Button variant="outline" size="lg" disabled={edited.length === 0 || !valid || saving} onClick={saveEdited}>
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </div>
  );
}
