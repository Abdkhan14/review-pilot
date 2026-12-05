import { describe, expect, it } from "vitest";
import { costUsd } from "./llm-pricing";

describe("costUsd", () => {
  it("prices cached input tokens at the cached rate", () => {
    // gpt-5.6-luna: $0.20 input, $0.02 cached input, $1.20 output per million tokens.
    const cost = costUsd("gpt-5.6-luna", { inputTokens: 1_000_000, cachedInputTokens: 400_000, outputTokens: 500_000 });

    expect(cost).toBeCloseTo(0.6 * 0.2 + 0.4 * 0.02 + 0.5 * 1.2);
  });

  it("prices a dated snapshot like its base model", () => {
    const usage = { inputTokens: 1000, cachedInputTokens: 0, outputTokens: 1000 };

    expect(costUsd("gpt-5.4-mini-2026-03-17", usage)).toBe(costUsd("gpt-5.4-mini", usage));
  });

  it("has no cost for a model without a price", () => {
    expect(costUsd("gpt-9", { inputTokens: 10, cachedInputTokens: 0, outputTokens: 10 })).toBeUndefined();
  });
});
