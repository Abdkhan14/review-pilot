"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { usePlaceSearch, type PlaceSuggestion } from "@/hooks/usePlaceSearch";
import { useCreateDemo } from "@/hooks/useCreateDemo";
import { ShopDetailsFields } from "@/components/catalog/ShopDetailsFields";
import { PlaceSearch } from "@/components/places/PlaceSearch";
import { namedItems, type CatalogItem } from "@/lib/catalog-items";
import { DEMO_LIMITS } from "@/lib/demo";
import { DemoResult } from "./DemoResult";
import { DemoQrPlaceholder } from "./DemoQrPlaceholder";
import { DemoError } from "./DemoError";

export function DemoWidget() {
  const [selectedPlace, setSelectedPlace] = useState<PlaceSuggestion | null>(null);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const search = usePlaceSearch();
  const { state: demoState, create, reset } = useCreateDemo();

  function handleSelect(place: PlaceSuggestion) {
    setSelectedPlace(place);
    search.setQuery("");
  }

  function handleClearPlace() {
    setSelectedPlace(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlace || !notes.trim()) return;
    await create({
      placeId: selectedPlace.placeId,
      notes,
      catalogItems: namedItems(items),
      sessionToken: search.sessionToken,
    });
  }

  function handleMakeAnother() {
    reset();
    setSelectedPlace(null);
    setNotes("");
    setItems([]);
    search.reset();
  }

  const hasResult = demoState.status === "result";
  const isLoading = demoState.status === "loading";
  const canSubmit = !!selectedPlace && notes.trim().length > 0 && !isLoading;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Left column: form (locked while result showing) or error */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 flex flex-col gap-4">
        {demoState.status === "error" ? (
          <DemoError code={demoState.code} onTryAgain={handleMakeAnother} />
        ) : (
          <fieldset disabled={hasResult} className="contents">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <PlaceSearch
                query={search.query}
                onQueryChange={search.setQuery}
                state={search.state}
                selected={selectedPlace}
                onSelect={handleSelect}
                onClear={handleClearPlace}
              />

              <ShopDetailsFields
                notes={notes}
                items={items}
                onNotesChange={setNotes}
                onItemsChange={setItems}
                notesMaxLength={DEMO_LIMITS.notes}
                maxItems={DEMO_LIMITS.items}
              />

              <Button type="submit" className="w-full" disabled={!canSubmit}>
                {isLoading ? "Creating demo…" : "Generate demo link"}
              </Button>
            </form>
          </fieldset>
        )}
      </div>

      {/* Right column: result or placeholder */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 flex flex-col justify-center gap-4">
        {hasResult ? (
          <DemoResult
            result={demoState.data}
            onMakeAnother={handleMakeAnother}
          />
        ) : (
          <DemoQrPlaceholder loading={isLoading} />
        )}
      </div>
    </div>
  );
}
