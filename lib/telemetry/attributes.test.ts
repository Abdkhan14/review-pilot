import { describe, expect, it } from "vitest";
import { businessAttributes, geoAttributes, userAttributes } from "./attributes";

describe("businessAttributes", () => {
  it("names the business and its plan, leaving out an empty owner", () => {
    const business = { id: "b1", slug: "joes", name: "Joe's", tier: "BASIC", ownerId: null };

    expect(businessAttributes(business, "trial")).toEqual({
      "business.id": "b1",
      "business.slug": "joes",
      "business.name": "Joe's",
      "business.tier": "BASIC",
      "business.plan": "trial",
    });
  });
});

describe("userAttributes", () => {
  it("defaults a missing role to user and records an impersonating admin", () => {
    const user = { id: "u1", name: "Ann", email: "ann@example.com", role: null, impersonatedBy: "admin1" };

    expect(userAttributes(user)).toEqual({ "user.role": "user", "user.impersonated_by": "admin1" });
  });
});

describe("geoAttributes", () => {
  it("reads Vercel's geo headers and decodes the city", () => {
    const headers = new Headers({
      "x-vercel-ip-country": "BR",
      "x-vercel-ip-country-region": "SP",
      "x-vercel-ip-city": "S%C3%A3o%20Paulo",
    });

    expect(geoAttributes(headers)).toEqual({ "geo.country": "BR", "geo.region": "SP", "geo.city": "São Paulo" });
  });

  it("is empty outside Vercel", () => {
    expect(geoAttributes(new Headers())).toEqual({});
  });
});
