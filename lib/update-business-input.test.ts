import { describe, it, expect } from "vitest";
import { ownershipMismatch, parseUpdateBusinessInput } from "./update-business-input";

describe("parseUpdateBusinessInput", () => {
  it("accepts a valid BASIC tier body", () => {
    const result = parseUpdateBusinessInput({ tier: "BASIC" });
    expect(result).toEqual({ ok: true, input: { tier: "BASIC" } });
  });

  it("accepts a valid SAAS tier body", () => {
    const result = parseUpdateBusinessInput({ tier: "SAAS" });
    expect(result).toEqual({ ok: true, input: { tier: "SAAS" } });
  });

  it("accepts customInstructions when provided", () => {
    const result = parseUpdateBusinessInput({
      tier: "BASIC",
      customInstructions: "mention the garlic knots",
    });
    expect(result).toEqual({
      ok: true,
      input: { tier: "BASIC", customInstructions: "mention the garlic knots" },
    });
  });

  it("converts empty-string customInstructions to null", () => {
    const result = parseUpdateBusinessInput({ tier: "SAAS", customInstructions: "" });
    expect(result).toEqual({ ok: true, input: { tier: "SAAS", customInstructions: null } });
  });

  it("converts null customInstructions to null", () => {
    const result = parseUpdateBusinessInput({ tier: "BASIC", customInstructions: null });
    expect(result).toEqual({ ok: true, input: { tier: "BASIC", customInstructions: null } });
  });

  it("encodes catalogItems for storage", () => {
    const result = parseUpdateBusinessInput({ catalogItems: [{ name: "Garlic Knots", type: "Sides" }] });
    expect(result).toEqual({
      ok: true,
      input: { catalogItems: JSON.stringify([{ name: "Garlic Knots", type: "Sides", description: "" }]) },
    });
  });

  it("accepts shop notes without a tier", () => {
    const result = parseUpdateBusinessInput({ customInstructions: "notes" });
    expect(result).toEqual({ ok: true, input: { customInstructions: "notes" } });
  });

  it("returns error when there's nothing to update", () => {
    expect(parseUpdateBusinessInput({})).toEqual({ ok: false, error: "nothing to update" });
  });

  it("accepts the owned-QR plan and limit fields", () => {
    const result = parseUpdateBusinessInput({
      sponsoredPlan: "ASSISTED",
      dailyHandoffLimit: 10,
      limitsDisabled: true,
      restartTrial: true,
    });
    expect(result).toEqual({
      ok: true,
      input: { sponsoredPlan: "ASSISTED", dailyHandoffLimit: 10, limitsDisabled: true, restartTrial: true },
    });
  });

  it("accepts null to clear the sponsor and the QR's own limit", () => {
    const result = parseUpdateBusinessInput({ sponsoredPlan: null, dailyHandoffLimit: null });
    expect(result).toEqual({ ok: true, input: { sponsoredPlan: null, dailyHandoffLimit: null } });
  });

  it.each([
    [{ sponsoredPlan: "PRO" }, 'sponsoredPlan must be "BASIC", "ASSISTED" or null'],
    [{ dailyHandoffLimit: -1 }, "dailyHandoffLimit can't be negative"],
    [{ dailyHandoffLimit: 2.5 }, "dailyHandoffLimit must be a whole number"],
    [{ restartTrial: false }, "restartTrial must be true"],
  ])("rejects %j", (body, error) => {
    expect(parseUpdateBusinessInput(body)).toEqual({ ok: false, error });
  });

  it("returns error for invalid tier value", () => {
    const result = parseUpdateBusinessInput({ tier: "PRO" });
    expect(result).toEqual({ ok: false, error: 'tier must be "BASIC" or "SAAS"' });
  });

  it("returns error when body is not an object", () => {
    expect(parseUpdateBusinessInput(null)).toEqual({
      ok: false,
      error: "body must be a JSON object",
    });
    expect(parseUpdateBusinessInput("string")).toEqual({
      ok: false,
      error: "body must be a JSON object",
    });
    expect(parseUpdateBusinessInput([])).toEqual({
      ok: false,
      error: "body must be a JSON object",
    });
  });

  it("drops slug / name / placeId if the client sends them", () => {
    const result = parseUpdateBusinessInput({
      tier: "BASIC",
      slug: "injected-slug",
      name: "Hacked Name",
      placeId: "ChIJhack",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input).not.toHaveProperty("slug");
      expect(result.input).not.toHaveProperty("name");
      expect(result.input).not.toHaveProperty("placeId");
    }
  });
});

describe("ownershipMismatch", () => {
  it("keeps tiers to old businesses and plans and limits to owned QRs", () => {
    expect(ownershipMismatch({ ownerId: "maria" }, { tier: "SAAS" })).toBe("owned QRs have no tier");
    expect(ownershipMismatch({ ownerId: null }, { limitsDisabled: true })).toBe("only owned QRs have plans and limits");
    expect(ownershipMismatch({ ownerId: "maria" }, { sponsoredPlan: "BASIC" })).toBeNull();
    expect(ownershipMismatch({ ownerId: null }, { tier: "BASIC", customInstructions: null })).toBeNull();
  });
});
