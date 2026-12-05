/** USD per million tokens, Standard tier, short context (<=272K input), from developers.openai.com/api/docs/pricing (December 2026). */
type ModelPrice = { input: number; cachedInput: number; output: number };

const PRICES: Record<string, ModelPrice> = {
  "gpt-5.6-luna": { input: 0.2, cachedInput: 0.02, output: 1.2 },
  "gpt-5.4-mini": { input: 0.75, cachedInput: 0.075, output: 4.5 },
};

const TOKENS_PER_PRICE_UNIT = 1_000_000;

/** Token counts for one call. Cached input tokens are a subset of input tokens. */
export type TokenUsage = { inputTokens: number; cachedInputTokens: number; outputTokens: number };

/** The price for a model id, including dated snapshots such as "gpt-5.4-mini-2026-03-17". */
function priceFor(model: string): ModelPrice | undefined {
  const key = Object.keys(PRICES)
    .filter((name) => model === name || model.startsWith(`${name}-`))
    .sort((a, b) => b.length - a.length)[0];
  return key ? PRICES[key] : undefined;
}

/** What a call cost in USD, or undefined when the model has no price yet. */
export function costUsd(model: string, usage: TokenUsage): number | undefined {
  const price = priceFor(model);
  if (!price) return undefined;
  const uncachedInput = usage.inputTokens - usage.cachedInputTokens;
  const total =
    uncachedInput * price.input + usage.cachedInputTokens * price.cachedInput + usage.outputTokens * price.output;
  return total / TOKENS_PER_PRICE_UNIT;
}
