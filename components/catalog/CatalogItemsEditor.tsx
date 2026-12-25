"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATALOG_LIMITS, namedItems, type CatalogItem } from "@/lib/catalog-items";

const FIELDS = [
  { field: "name", label: "Name", placeholder: "Name, e.g. Chicken Shawarma Platter" },
  { field: "type", label: "Type", placeholder: "Type, e.g. Mains" },
  { field: "description", label: "Description", placeholder: "Description, e.g. chicken shawarma on saj bread" },
] as const;

type FieldSpec = (typeof FIELDS)[number];
type Field = FieldSpec["field"];

const BLANK_ITEM: CatalogItem = { name: "", type: "", description: "" };

type CardProps = {
  item: CatalogItem;
  position: number;
  typeListId: string;
  focusName: boolean;
  onEdit: (field: Field, value: string) => void;
  /** Left out for the blank card shown when there are no items, which has nothing to remove. */
  onRemove?: () => void;
};

function ItemCard({ item, position, typeListId, focusName, onEdit, onRemove }: CardProps) {
  const input = ({ field, label, placeholder }: FieldSpec) => (
    <Input
      key={field}
      aria-label={`${label} of item ${position}`}
      value={item[field]}
      onChange={(e) => onEdit(field, e.target.value)}
      maxLength={CATALOG_LIMITS[field]}
      placeholder={placeholder}
      list={field === "type" ? typeListId : undefined}
      autoFocus={field === "name" && focusName}
    />
  );
  const [name, ...details] = FIELDS;

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
      <div className="flex items-center gap-2">
        {input(name)}
        {onRemove && (
          <Button
            type="button"
            variant="ghost"
            aria-label={`Remove ${item.name.trim() || `item ${position}`}`}
            onClick={onRemove}
            className="h-10 px-2 text-zinc-500"
          >
            <X className="size-4" aria-hidden />
          </Button>
        )}
      </div>
      {details.map(input)}
    </li>
  );
}

type Props = {
  items: CatalogItem[];
  onChange: (items: CatalogItem[]) => void;
  maxItems?: number;
};

/** The shop's menu or services, one card per item. */
export function CatalogItemsEditor({ items, onChange, maxItems = CATALOG_LIMITS.items }: Props) {
  const typeListId = useId();
  // Cards the page loaded with must not steal focus; only ones added by a click do.
  const [focusNewCard, setFocusNewCard] = useState(false);
  // An empty list still shows one card to fill in, so the first item needs no extra click.
  const cards = items.length > 0 ? items : [BLANK_ITEM];
  const typesInUse = [...new Set(items.map((item) => item.type.trim()).filter(Boolean))];

  function addItem() {
    setFocusNewCard(true);
    // Menus are usually typed in one section at a time, so a new card starts in the last card's type.
    onChange([...cards, { ...BLANK_ITEM, type: cards[cards.length - 1].type }]);
  }

  function editItem(index: number, field: Field, value: string) {
    onChange(cards.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {cards.map((item, index) => (
          <ItemCard
            key={index}
            item={item}
            position={index + 1}
            typeListId={typeListId}
            focusName={focusNewCard && index === cards.length - 1}
            onEdit={(field, value) => editItem(index, field, value)}
            onRemove={items.length > 0 ? () => onChange(items.filter((_, i) => i !== index)) : undefined}
          />
        ))}
      </ul>
      <datalist id={typeListId}>
        {typesInUse.map((type) => (
          <option key={type} value={type} />
        ))}
      </datalist>
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={addItem}
          disabled={cards.length >= maxItems}
          className="gap-1.5"
        >
          <Plus className="size-4" aria-hidden />
          Add item
        </Button>
        <p className="text-sm text-zinc-500">
          {namedItems(items).length} of {maxItems} items
        </p>
      </div>
    </div>
  );
}
