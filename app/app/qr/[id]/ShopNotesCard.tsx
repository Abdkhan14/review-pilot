"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CatalogItemsEditor } from "@/components/catalog/CatalogItemsEditor";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateQr } from "@/hooks/useUpdateQr";
import { namedItems, type CatalogItem } from "@/lib/catalog-items";
import { shortDate } from "@/lib/format";
import { SHOP_NOTES_HELP, SHOP_NOTES_PLACEHOLDER } from "@/lib/shop-notes";
import { Panel } from "./Panel";

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

type Props = {
  id: string;
  initialNotes: string;
  initialItems: CatalogItem[];
  /** ISO date Google info was last saved, or null if never. */
  detailsFetchedAt: string | null;
};

const sameItems = (a: CatalogItem[], b: CatalogItem[]) => JSON.stringify(a) === JSON.stringify(b);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
      {children}
    </div>
  );
}

export function ShopNotesCard({ id, initialNotes, initialItems, detailsFetchedAt }: Props) {
  const { updateQr, loading } = useUpdateQr(id);
  const [notes, setNotes] = useState(initialNotes);
  const [items, setItems] = useState(initialItems);
  const [saved, setSaved] = useState({ notes: initialNotes, items: initialItems });
  const [fetchedAt, setFetchedAt] = useState(detailsFetchedAt);

  const unchanged = notes === saved.notes && sameItems(namedItems(items), saved.items);

  async function saveDetails() {
    const result = await updateQr({ customInstructions: notes, catalogItems: namedItems(items) });
    if (!result) {
      toast.error(SAVE_FAILED);
      return;
    }
    const stored = { notes: result.customInstructions ?? "", items: result.catalogItems };
    setNotes(stored.notes);
    setItems(stored.items);
    setSaved(stored);
    toast.success("Shop details saved");
  }

  async function refreshGoogleInfo() {
    const result = await updateQr({ refreshPlace: true });
    if (!result) {
      toast.error("Couldn't refresh Google info. Try again in a minute.");
      return;
    }
    setFetchedAt(result.detailsFetchedAt);
    toast.success("Google info refreshed");
  }

  return (
    <Panel title="Shop details">
      <Section title="Shop notes">
        <p className="text-sm text-zinc-600">{SHOP_NOTES_HELP}</p>
        <Textarea
          aria-label="Shop notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          maxLength={4000}
          placeholder={SHOP_NOTES_PLACEHOLDER}
        />
      </Section>
      <Section title="Menu or services">
        <CatalogItemsEditor items={items} onChange={setItems} />
      </Section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">
          {fetchedAt ? `Google info saved ${shortDate(new Date(fetchedAt))} · ` : ""}
          <button
            type="button"
            onClick={refreshGoogleInfo}
            disabled={loading}
            className="font-medium text-zinc-900 underline disabled:opacity-50"
          >
            Refresh Google info
          </button>
        </p>
        <Button size="lg" onClick={saveDetails} disabled={loading || unchanged}>
          Save changes
        </Button>
      </div>
    </Panel>
  );
}
