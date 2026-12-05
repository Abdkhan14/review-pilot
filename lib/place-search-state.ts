export type PlaceSuggestion = {
  placeId: string;
  name: string;
  address: string;
};

export type PlaceSearchState =
  | { status: "idle" }
  /** `places` are the previous results, kept on screen until the new ones arrive. */
  | { status: "loading"; places: PlaceSuggestion[] }
  | { status: "results"; places: PlaceSuggestion[] }
  | { status: "error" };

export const NO_PLACES: PlaceSuggestion[] = [];

/** The places a search box should list for this state. */
export function placesOf(state: PlaceSearchState): PlaceSuggestion[] {
  return "places" in state ? state.places : NO_PLACES;
}
