"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATALOG_LIMITS, type CatalogItem } from "@/lib/catalog-items";
import { CATALOG_HELP } from "@/lib/shop-notes";

const FIELDS = [
  { field: "name", label: "Name", placeholder: "Chicken Shawarma Platter" },
  { field: "type", label: "Type", placeholder: "Mains" },
  { field: "description", label: "Description", placeholder: "Chicken shawarma on saj bread" },
] as const;

type Field = (typeof FIELDS)[number]["field"];

// Sized by the editor's own width, since it sits in both wide pages and narrow columns.
const COLUMNS = "grid flex-1 grid-cols-[1fr_2fr] gap-2 @lg:grid-cols-[2fr_1fr_2fr]";
const NAME_SPAN = "col-span-2 @lg:col-span-1";

type RowProps = {
  item: CatalogItem;
  position: number;
  typeListId: string;
  focusName: boolean;
  onEdit: (field: Field, value: string) => void;
  onRemove: () => void;
};

function ItemRow({ item, position, typeListId, focusName, onEdit, onRemove }: RowProps) {
  return (
    <li className="flex items-start gap-2">
      <div className={COLUMNS}>
        {FIELDS.map(({ field, label, placeholder }) => (
          <Input
            key={field}
            aria-label={`${label} of item ${position}`}
            value={item[field]}
            onChange={(e) => onEdit(field, e.target.value)}
            maxLength={CATALOG_LIMITS[field]}
            placeholder={placeholder}
            list={field === "type" ? typeListId : undefined}
            autoFocus={field === "name" && focusName}
            className={field === "name" ? NAME_SPAN : undefined}
          />
        ))}
      </div>
      <Button
        type="button"
        variant="ghost"
        aria-label={`Remove ${item.name.trim() || `item ${position}`}`}
        onClick={onRemove}
        className="h-10 px-2 text-zinc-500"
      >
        <X className="size-4" aria-hidden />
      </Button>
    </li>
  );
}

type Props = {
  items: CatalogItem[];
  onChange: (items: CatalogItem[]) => void;
};

/** The shop's menu or services as editable rows, one item per row. */
export function CatalogItemsEditor({ items, onChange }: Props) {
  const typeListId = useId();
  // Rows the page loaded with must not steal focus; only ones added by a click do.
  const [focusNewRow, setFocusNewRow] = useState(false);
  const isFull = items.length >= CATALOG_LIMITS.items;
  const typesInUse = [...new Set(items.map((item) => item.type.trim()).filter(Boolean))];

  function addItem() {
    setFocusNewRow(true);
    // Menus are usually typed in one section at a time, so a new row starts in the last row's type.
    onChange([...items, { name: "", type: items.at(-1)?.type ?? "", description: "" }]);
  }

  function editItem(index: number, field: Field, value: string) {
    onChange(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  return (
    <div className="@container flex flex-col gap-3">
      <p className="text-sm text-zinc-600">{CATALOG_HELP}</p>
      {items.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="hidden gap-2 pr-10 @lg:flex" aria-hidden>
            <div className={`${COLUMNS} text-xs font-medium text-zinc-500`}>
              {FIELDS.map(({ field, label }) => (
                <span key={field} className={field === "name" ? NAME_SPAN : undefined}>
                  {label}
                </span>
              ))}
            </div>
          </div>
          <ul className="flex flex-col gap-4 @lg:gap-2">
            {items.map((item, index) => (
              <ItemRow
                key={index}
                item={item}
                position={index + 1}
                typeListId={typeListId}
                focusName={focusNewRow && index === items.length - 1}
                onEdit={(field, value) => editItem(index, field, value)}
                onRemove={() => onChange(items.filter((_, i) => i !== index))}
              />
            ))}
          </ul>
          <datalist id={typeListId}>
            {typesInUse.map((type) => (
              <option key={type} value={type} />
            ))}
          </datalist>
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={addItem} disabled={isFull} className="gap-1.5">
          <Plus className="size-4" aria-hidden />
          Add item
        </Button>
        <p className="text-sm text-zinc-500">
          {items.length} of {CATALOG_LIMITS.items} items
        </p>
      </div>
    </div>
  );
}
