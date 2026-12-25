"use client";

import { useId } from "react";
import { PulseDot } from "@/components/ui/pulse-dot";
import { Textarea } from "@/components/ui/textarea";
import type { CatalogItem } from "@/lib/catalog-items";
import { SHOP_DETAILS_HELP, SHOP_NOTES_MAX_LENGTH, SHOP_NOTES_PLACEHOLDER } from "@/lib/shop-notes";
import { CatalogItemsEditor } from "./CatalogItemsEditor";

type Props = {
  notes: string;
  items: CatalogItem[];
  onNotesChange: (notes: string) => void;
  onItemsChange: (items: CatalogItem[]) => void;
  notesMaxLength?: number;
  maxItems?: number;
};

const LABEL = "text-sm font-medium text-zinc-900";

/** Everything a shop tells us about itself: its notes and what it sells. */
export function ShopDetailsFields({
  notes,
  items,
  onNotesChange,
  onItemsChange,
  notesMaxLength = SHOP_NOTES_MAX_LENGTH,
  maxItems,
}: Props) {
  const notesId = useId();

  return (
    <div className="flex flex-col gap-4">
      <p className="flex gap-2 text-sm text-zinc-600">
        <span className="mt-[5px]">
          <PulseDot />
        </span>
        {SHOP_DETAILS_HELP}
      </p>
      <div className="flex flex-col gap-2">
        <label htmlFor={notesId} className={LABEL}>
          Shop notes
        </label>
        <Textarea
          id={notesId}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          rows={3}
          maxLength={notesMaxLength}
          placeholder={SHOP_NOTES_PLACEHOLDER}
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className={LABEL}>Menu or services</p>
        <CatalogItemsEditor items={items} onChange={onItemsChange} maxItems={maxItems} />
      </div>
    </div>
  );
}
