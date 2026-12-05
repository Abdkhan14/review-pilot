import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Sentry from "@sentry/nextjs";
import { trackGeneration, trackHandoff } from "./events";

vi.mock("server-only", () => ({}));

const counted = () => vi.mocked(Sentry.metrics.count).mock.calls.map(([name, , options]) => [name, options?.attributes]);

describe("trackGeneration", () => {
  beforeEach(() => vi.clearAllMocks());

  it("counts each response status as its product outcome and records the wait", async () => {
    await trackGeneration(async () => Response.json({ reviews: [] }))();
    await trackGeneration(async () => new Response(null, { status: 409 }))();

    expect(counted()).toEqual([
      ["review.generation", { outcome: "success" }],
      ["review.generation", { outcome: "capped" }],
    ]);
    expect(Sentry.metrics.distribution).toHaveBeenCalledWith(
      "review.generation.duration",
      expect.any(Number),
      expect.objectContaining({ unit: "millisecond", attributes: { outcome: "success" } }),
    );
  });

  it("counts a thrown error and rethrows it", async () => {
    const boom = new Error("boom");

    await expect(trackGeneration(async () => Promise.reject(boom))()).rejects.toBe(boom);
    expect(counted()).toEqual([["review.generation", { outcome: "error" }]]);
  });
});

describe("trackHandoff", () => {
  beforeEach(() => vi.clearAllMocks());

  it("counts a handoff over the cap as capped", async () => {
    await trackHandoff(async () => new Response(null, { status: 429 }))();

    expect(counted()).toEqual([["review.handoff", { outcome: "capped" }]]);
  });
});
