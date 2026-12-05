import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/business-repo", () => ({ findBySlug: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    businessHandoff: { findUnique: vi.fn() },
  },
}));
vi.mock("@/lib/generate-drafts", () => ({
  generateDrafts: vi.fn(),
  GenerationError: class GenerationError extends Error {},
}));
vi.mock("@/lib/prompt-builder", () => ({
  buildPrompt: vi.fn(() => []),
  anglesForPrimaryType: vi.fn(() => [
    { label: "food angle", pick: "a main" },
    { label: "service angle", pick: "a main" },
    { label: "vibe angle", pick: "a main" },
  ]),
  voiceInstruction: vi.fn(() => "Voice: Be direct and factual."),
  lengthInstruction: vi.fn(() => "Length: Write 2-3 sentences."),
}));
vi.mock("@/lib/review-recipe", () => ({
  sampleRecipeTrio: vi.fn(() => [
    { length: "short", voice: "specific", opener: "i_first", item: "must", proseFact: "forbid", texture: "clean", typo: "clean" },
    { length: "medium", voice: "hedged", opener: "i_first", item: "optional", proseFact: "forbid", texture: "clean", typo: "clean" },
    { length: "short", voice: "clipped", opener: "i_first", item: "optional", proseFact: "allow", texture: "clean", typo: "clean" },
  ]),
}));
vi.mock("@/lib/review-texture", () => ({
  applyTexture: vi.fn((text: string) => text),
  applyTypo: vi.fn((text: string) => text),
}));

import * as repo from "@/lib/business-repo";
import * as generateDraftsLib from "@/lib/generate-drafts";
import * as promptBuilderLib from "@/lib/prompt-builder";
import { db } from "@/lib/db";
import { resetRateLimitStore } from "@/lib/rate-limit";
import { getSessionUser } from "@/lib/session";
import { NextRequest } from "next/server";
import { POST } from "./route";

const mockFindBySlug = vi.mocked(repo.findBySlug);
const mockGenerateDrafts = vi.mocked(generateDraftsLib.generateDrafts);
const mockBuildPrompt = vi.mocked(promptBuilderLib.buildPrompt);
const mockHandoffFindUnique = vi.mocked(db.businessHandoff.findUnique);
const mockSession = vi.mocked(getSessionUser);

const SNAPSHOT = {
  placeId: "ChIJ123",
  name: "Joe's Pizza",
  address: "123 Main St",
  primaryType: "pizza_restaurant",
  rating: 4.6,
  userRatingCount: 100,
  writeReviewUrl: "https://search.google.com/local/writereview?placeid=ChIJ123",
  reviews: [{ rating: 5, text: "Great!", relativeTime: "1 month ago" }],
  fetchedAt: "2026-09-20T00:00:00.000Z",
};

const SAAS_BUSINESS = {
  id: "cuid1",
  slug: "joes-pizza-ab12",
  name: "Joe's Pizza",
  tier: "SAAS",
  placeId: "ChIJ123",
  customInstructions: null,
  writeReviewUrl: SNAPSHOT.writeReviewUrl,
  details: JSON.stringify(SNAPSHOT),
  detailsFetchedAt: new Date("2026-09-20T00:00:00.000Z"),
  createdAt: new Date(),
};

const BASIC_BUSINESS = { ...SAAS_BUSINESS, tier: "BASIC" };

const THREE_DRAFTS = [
  { id: "a", angle: "food angle", text: "Great pizza!" },
  { id: "b", angle: "service angle", text: "Friendly staff." },
  { id: "c", angle: "vibe angle", text: "Lovely atmosphere." },
];

function makePost(slug: string, { testing = false }: { testing?: boolean } = {}): Promise<Response> {
  const url = testing
    ? `http://localhost/api/b/${slug}/generate?testing=true`
    : `http://localhost/api/b/${slug}/generate`;
  const req = new NextRequest(url, { method: "POST" });
  return POST(req, { params: Promise.resolve({ slug }) });
}

describe("POST /api/b/[slug]/generate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    // Default: no handoff row (not capped)
    mockHandoffFindUnique.mockResolvedValue(null);
    mockSession.mockResolvedValue(null);
  });

  it("returns 404 for an unknown slug", async () => {
    mockFindBySlug.mockResolvedValue(null);
    const res = await makePost("unknown-slug");
    expect(res.status).toBe(404);
    expect(mockGenerateDrafts).not.toHaveBeenCalled();
  });

  it("returns 404 for a business that has an owner", async () => {
    mockFindBySlug.mockResolvedValue({ ...SAAS_BUSINESS, ownerId: "usr_1" } as any);
    const res = await makePost("joes-pizza-ab12");
    expect(res.status).toBe(404);
    expect(mockGenerateDrafts).not.toHaveBeenCalled();
  });

  it("returns 403 for a BASIC tier business and does not call generateDrafts", async () => {
    mockFindBySlug.mockResolvedValue(BASIC_BUSINESS as any);
    const res = await makePost("joes-pizza-ab12");
    expect(res.status).toBe(403);
    expect(mockGenerateDrafts).not.toHaveBeenCalled();
  });

  it("returns 200 with reviews and writeReviewUrl for a SAAS business", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    const res = await makePost("joes-pizza-ab12");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.reviews).toHaveLength(3);
    expect(body.reviews[0]).toMatchObject({ id: "a", angle: "food angle" });
    expect(body.writeReviewUrl).toBe(SNAPSHOT.writeReviewUrl);
  });

  it("calls buildPrompt 3 times — one per draft slot", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");
    expect(mockBuildPrompt).toHaveBeenCalledTimes(3);
  });

  it("passes draft ids a, b, c to the three buildPrompt calls", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");
    const ids = mockBuildPrompt.mock.calls.map((c) => c[0].id);
    expect(ids).toEqual(["a", "b", "c"]);
  });

  it("passes slots with edit context to generateDrafts — each slot has shopName and starIntent", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");
    const slots = mockGenerateDrafts.mock.calls[0][0];
    expect(slots).toHaveLength(3);
    for (const slot of slots) {
      expect(slot).toHaveProperty("messages");
      expect(slot.edit.shopName).toBe("Joe's Pizza");
      expect(slot.edit.starIntent).toBe(5);
    }
  });

  it("returns 500 when GenerationError is thrown and does not leak model output", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as any);
    const { GenerationError } = await import("@/lib/generate-drafts");
    mockGenerateDrafts.mockRejectedValue(
      new GenerationError("model returned non-JSON content"),
    );
    const res = await makePost("joes-pizza-ab12");
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toHaveProperty("error");
    expect(body.error).not.toContain("model returned non-JSON content");
  });

  it("passes an assigned item from catalog to buildPrompt (non-skip slots) when notes have list items", async () => {
    const businessWithNotes = {
      ...SAAS_BUSINESS,
      customInstructions: "# Mains\n- Shawarma\n- Mixed Grill\n\n# Sides\n- Hummus\n- Falafel\n\n# Drinks\n- Mint Tea",
    };
    mockFindBySlug.mockResolvedValue(businessWithNotes as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");

    const validItems = new Set(["Shawarma", "Mixed Grill", "Hummus", "Falafel", "Mint Tea"]);
    const call0 = mockBuildPrompt.mock.calls[0][0];
    const call1 = mockBuildPrompt.mock.calls[1][0];
    expect(validItems.has(call0.assignedItem!)).toBe(true);
    expect(validItems.has(call1.assignedItem!)).toBe(true);
  });

  it("passes an assignedItem to every draft slot when catalog items are available", async () => {
    const businessWithNotes = {
      ...SAAS_BUSINESS,
      customInstructions: "# Mains\n- Shawarma\n- Mixed Grill\n\n# Sides\n- Hummus",
    };
    mockFindBySlug.mockResolvedValue(businessWithNotes as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");

    for (const [call] of mockBuildPrompt.mock.calls) {
      expect(call.assignedItem).toBeDefined();
    }
  });

  it("does not pass the full item catalog to buildPrompt — only prose", async () => {
    const businessWithNotes = {
      ...SAAS_BUSINESS,
      customInstructions: "Don't mention wait times.\n\n# Mains\n- Shawarma\n- Mixed Grill\n\n# Sides\n- Hummus",
    };
    mockFindBySlug.mockResolvedValue(businessWithNotes as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");

    for (const [call] of mockBuildPrompt.mock.calls) {
      expect(call.customInstructions).toContain("Don't mention wait times.");
      expect(call.customInstructions).not.toContain("Shawarma");
      expect(call.customInstructions).not.toContain("Hummus");
    }
  });

  it("passes no assignedItem to any buildPrompt call when notes have no list items", async () => {
    const businessWithProseOnly = {
      ...SAAS_BUSINESS,
      customInstructions: "Always mention the open kitchen.",
    };
    mockFindBySlug.mockResolvedValue(businessWithProseOnly as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");

    for (const [call] of mockBuildPrompt.mock.calls) {
      expect(call.assignedItem).toBeUndefined();
      expect(call.customInstructions).toBe("Always mention the open kitchen.");
    }
  });

  it("returns 429 on the 6th request in the window and does not call generateDrafts", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    for (let i = 0; i < 5; i++) {
      const res = await makePost("joes-pizza-ab12");
      expect(res.status).toBe(200);
    }
    const res = await makePost("joes-pizza-ab12");
    expect(res.status).toBe(429);
    expect(mockGenerateDrafts).toHaveBeenCalledTimes(5);
  });

  it("returns 409 daily_cap when the business has reached the daily handoff limit", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as any);
    const today = new Date().toISOString().slice(0, 10);
    mockHandoffFindUnique.mockResolvedValue({ businessId: SAAS_BUSINESS.id, count: 6, day: today });
    const res = await makePost("joes-pizza-ab12");
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toBe("daily_cap");
    expect(body.retryAt).toBeTypeOf("number");
    expect(mockGenerateDrafts).not.toHaveBeenCalled();
  });

  it("returns 200 when capped for an admin's ?testing=true — skips cap check entirely", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as never);
    mockSession.mockResolvedValue({ id: "usr_admin", name: "A", email: "a@x.com", role: "admin" });
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    const today = new Date().toISOString().slice(0, 10);
    mockHandoffFindUnique.mockResolvedValue({ businessId: SAAS_BUSINESS.id, count: 6, day: today });
    const res = await makePost("joes-pizza-ab12", { testing: true });
    expect(res.status).toBe(200);
    expect(mockHandoffFindUnique).not.toHaveBeenCalled();
    expect(mockGenerateDrafts).toHaveBeenCalledTimes(1);
  });

  it("keeps the daily cap when ?testing=true comes from anyone who isn't an admin", async () => {
    mockFindBySlug.mockResolvedValue(SAAS_BUSINESS as never);
    const today = new Date().toISOString().slice(0, 10);
    mockHandoffFindUnique.mockResolvedValue({ businessId: SAAS_BUSINESS.id, count: 6, day: today });

    expect((await makePost("joes-pizza-ab12", { testing: true })).status).toBe(409);
    mockSession.mockResolvedValue({ id: "usr_maria", name: "M", email: "m@x.com", role: "user" });
    expect((await makePost("joes-pizza-ab12", { testing: true })).status).toBe(409);
    expect(mockGenerateDrafts).not.toHaveBeenCalled();
  });

  it("splits item name from description — buildPrompt gets name only as assignedItem, description as itemContext", async () => {
    const businessWithDescriptions = {
      ...SAAS_BUSINESS,
      customInstructions: "# Mains\n- Chicken Saj Arabi Platter (chicken shawarma on saj bread)\n- Mixed Grill (assorted grilled meats)\n- Lamb Kofta Wrap (spiced lamb kofta in a wrap)",
    };
    mockFindBySlug.mockResolvedValue(businessWithDescriptions as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");

    for (const [call] of mockBuildPrompt.mock.calls) {
      // assignedItem must be just the name — no parenthetical
      expect(call.assignedItem).not.toContain("(");
      expect(call.assignedItem).not.toContain(")");
      // itemContext must be the description only
      expect(call.itemContext).toBeDefined();
      expect(call.itemContext).not.toContain("(");
    }
  });

  it("passes undefined itemContext when the catalog item has no parenthetical description", async () => {
    const businessWithPlainItems = {
      ...SAAS_BUSINESS,
      customInstructions: "# Mains\n- Shawarma\n- Mixed Grill\n\n# Sides\n- Hummus",
    };
    mockFindBySlug.mockResolvedValue(businessWithPlainItems as any);
    mockGenerateDrafts.mockResolvedValue(THREE_DRAFTS);
    await makePost("joes-pizza-ab12");

    for (const [call] of mockBuildPrompt.mock.calls) {
      expect(call.itemContext).toBeUndefined();
    }
  });
});
