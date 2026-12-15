"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ShopDetailsFields } from "@/components/catalog/ShopDetailsFields";
import { Button } from "@/components/ui/button";
import { useUpdateQr } from "@/hooks/useUpdateQr";
import { namedItems, type CatalogItem } from "@/lib/catalog-items";
import { GoogleInfoRefresh } from "./GoogleInfoRefresh";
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

export function ShopNotesCard({ id, initialNotes, initialItems, detailsFetchedAt }: Props) {
  const { updateQr, loading } = useUpdateQr(id);
  const [notes, setNotes] = useState(initialNotes);
  const [items, setItems] = useState(initialItems);
  const [saved, setSaved] = useState({ notes: initialNotes, items: initialItems });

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

  return (
    <Panel title="Shop details">
      <ShopDetailsFields notes={notes} items={items} onNotesChange={setNotes} onItemsChange={setItems} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GoogleInfoRefresh id={id} detailsFetchedAt={detailsFetchedAt} />
        <Button size="lg" onClick={saveDetails} disabled={loading || unchanged}>
          Save changes
        </Button>
      </div>
    </Panel>
  );
}
