"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { tokens } from "@/app/tokens";
import { useUpdateBusiness } from "@/hooks/useUpdateBusiness";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ShopDetailsFields } from "@/components/catalog/ShopDetailsFields";
import { namedItems, type CatalogItem } from "@/lib/catalog-items";

type Props = {
  id: string;
  name: string;
  slug: string;
  scanUrl: string;
  /** Null for owned QRs, whose plan comes from payments rather than a tier. */
  initialTier: "BASIC" | "SAAS" | null;
  /** For owned QRs, whether the current plan shows drafts. A business with a tier goes by the tier. */
  planWritesDrafts: boolean;
  initialNotes: string;
  initialItems: CatalogItem[];
};

export default function EditBusinessForm({
  id,
  name,
  slug,
  scanUrl,
  initialTier,
  planWritesDrafts,
  initialNotes,
  initialItems,
}: Props) {
  const router = useRouter();
  const { updateBusiness, loading, error } = useUpdateBusiness();

  const hasTier = initialTier !== null;
  const [tier, setTier] = useState<"BASIC" | "SAAS" | "">(initialTier ?? "");
  const [customInstructions, setCustomInstructions] = useState(initialNotes);
  const [items, setItems] = useState(initialItems);
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  // Shop details only feed drafts, so they are hidden where no drafts are shown.
  const asksForShopDetails = hasTier ? tier === "SAAS" : planWritesDrafts;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (hasTier && !tier) {
      setFieldErrors(["Tier is required"]);
      return;
    }

    setFieldErrors([]);

    const result = await updateBusiness(id, {
      ...(hasTier && { tier: tier as "BASIC" | "SAAS" }),
      ...(asksForShopDetails && {
        customInstructions: customInstructions.trim() || null,
        catalogItems: namedItems(items),
      }),
    });

    if (result) {
      router.push("/admin");
    }
  }

  const displayError = fieldErrors.length > 0 ? fieldErrors.join(". ") : error;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-6">
      <div>
        <p className="text-sm font-medium text-zinc-500">Name</p>
        <p className="mt-1 text-sm">{name}</p>
      </div>

      <div>
        <p className="text-sm font-medium text-zinc-500">Slug</p>
        <p className="mt-1 font-mono text-sm text-zinc-500">{slug}</p>
      </div>

      <div>
        <p className="text-sm font-medium text-zinc-500">Test link</p>
        <p className="mt-1 text-xs text-zinc-500">
          Scanning the QR code opens this page.
        </p>
        <a
          href={scanUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 block break-all font-mono text-sm text-zinc-700 underline"
        >
          {scanUrl}
        </a>
      </div>

      {hasTier && (
        <>
          <label htmlFor="tier" className="text-sm font-medium">
            Tier
          </label>
          <div className="relative">
            <select
              id="tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as "BASIC" | "SAAS" | "")}
              className={`w-full appearance-none rounded-md border ${tokens.border} bg-white px-3 py-2 pr-8 text-sm outline-none focus:ring-1 focus:ring-zinc-400`}
            >
              <option value="">Select tier</option>
              <option value="BASIC">BASIC</option>
              <option value="SAAS">SAAS</option>
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400">
              ▾
            </span>
          </div>
        </>
      )}

      {asksForShopDetails && (
        <div>
          <p className="mb-3 text-sm font-medium">About the shop (optional)</p>
          <ShopDetailsFields
            notes={customInstructions}
            items={items}
            onNotesChange={setCustomInstructions}
            onItemsChange={setItems}
          />
        </div>
      )}

      {displayError && (
        <Alert variant="destructive">{displayError}</Alert>
      )}

      {(hasTier || asksForShopDetails) && (
        <Button type="submit" variant="outline" disabled={loading} className="w-full">
          {loading ? "Saving…" : "Save changes"}
        </Button>
      )}
    </form>
  );
}
