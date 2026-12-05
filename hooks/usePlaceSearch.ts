"use client";

import { useState, useEffect } from "react";
import { api } from "@/hooks/api";
import { NO_PLACES, placesOf, type PlaceSearchState, type PlaceSuggestion } from "@/lib/place-search-state";

export type { PlaceSearchState, PlaceSuggestion };

/** What one search session has learned so far. */
type SearchMemory = {
  /** Remembered per query, so going back to an earlier query needs no request. */
  resultsByQuery: Record<string, PlaceSuggestion[]>;
  failedQuery: string | null;
  previousPlaces: PlaceSuggestion[];
};

const DEBOUNCE_MS = 150;
const MIN_QUERY_LENGTH = 2;
const EMPTY_MEMORY: SearchMemory = { resultsByQuery: {}, failedQuery: null, previousPlaces: NO_PLACES };

function isSearchable(query: string): boolean {
  return query.length >= MIN_QUERY_LENGTH;
}

function stateFor(query: string, memory: SearchMemory): PlaceSearchState {
  if (!isSearchable(query)) return { status: "idle" };
  const found = memory.resultsByQuery[query];
  if (found) return { status: "results", places: found };
  if (memory.failedQuery === query) return { status: "error" };
  return { status: "loading", places: memory.previousPlaces };
}

function withResults(memory: SearchMemory, query: string, places: PlaceSuggestion[]): SearchMemory {
  return { ...memory, resultsByQuery: { ...memory.resultsByQuery, [query]: places } };
}

async function fetchPlaces(input: string, sessionToken: string): Promise<PlaceSuggestion[]> {
  const res = await api.post<{ places: PlaceSuggestion[] }>("/api/places/autocomplete", { input, sessionToken });
  return res.data.places;
}

export function usePlaceSearch() {
  const [query, setQueryText] = useState("");
  const [memory, setMemory] = useState(EMPTY_MEMORY);
  // One token per search lifecycle so Google bills autocomplete + details as one session.
  const [sessionToken, setSessionToken] = useState(() => crypto.randomUUID());

  const state = stateFor(query, memory);
  const searching = state.status === "loading";

  useEffect(() => {
    if (!searching) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const places = await fetchPlaces(query, sessionToken);
        if (!cancelled) setMemory((known) => withResults(known, query, places));
      } catch {
        if (!cancelled) setMemory((known) => ({ ...known, failedQuery: query }));
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, sessionToken, searching]);

  function setQuery(next: string) {
    const previousPlaces = isSearchable(next) ? placesOf(state) : NO_PLACES;
    setMemory((known) => ({ ...known, failedQuery: null, previousPlaces }));
    setQueryText(next);
  }

  function reset() {
    setQueryText("");
    setMemory(EMPTY_MEMORY);
    setSessionToken(crypto.randomUUID());
  }

  return { query, setQuery, state, sessionToken, reset };
}
