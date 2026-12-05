/// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import type { PlaceSearchState } from "@/lib/place-search-state";
import { PlaceSearch } from "./PlaceSearch";

const JOES = { placeId: "ChIJ_joes", name: "Joe's Pizza", address: "214 Mulberry St" };

afterEach(cleanup);

function renderSearch(state: PlaceSearchState) {
  render(
    <PlaceSearch
      query="joe"
      onQueryChange={vi.fn()}
      state={state}
      selected={null}
      onSelect={vi.fn()}
      onClear={vi.fn()}
    />,
  );
  return screen.getByRole("combobox");
}

describe("PlaceSearch", () => {
  it("marks the input busy and keeps the previous results listed while searching", () => {
    const input = renderSearch({ status: "loading", places: [JOES] });
    expect(input.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("option").textContent).toContain("Joe's Pizza");
  });

  it("says so when a search finds no shops", () => {
    const input = renderSearch({ status: "results", places: [] });
    expect(input.getAttribute("aria-busy")).toBe("false");
    expect(screen.getByText("No shops found. Try the full name.")).toBeTruthy();
    expect(screen.queryByRole("option")).toBeNull();
  });
});
