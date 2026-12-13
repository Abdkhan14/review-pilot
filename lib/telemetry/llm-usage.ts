import "server-only";
import * as Sentry from "@sentry/nextjs";
import type OpenAI from "openai";
import { costUsd, type TokenUsage } from "./llm-pricing";

/** The two model calls behind each draft: writing it, then the humanize edit. */
export type ReviewStep = "draft" | "humanize";

type LlmCall = {
  model: string;
  step: ReviewStep;
  usage: OpenAI.CompletionUsage | undefined;
  durationMs: number;
};

function tokenUsage(usage: OpenAI.CompletionUsage): TokenUsage {
  return {
    inputTokens: usage.prompt_tokens,
    cachedInputTokens: usage.prompt_tokens_details?.cached_tokens ?? 0,
    outputTokens: usage.completion_tokens,
  };
}

/** Records the duration, tokens and USD cost of one OpenAI call. */
export function recordLlmCall({ model, step, usage, durationMs }: LlmCall): void {
  const attributes = { model, "review.step": step };
  Sentry.metrics.distribution("llm.call.duration", durationMs, { unit: "millisecond", attributes });
  if (!usage) {
    Sentry.logger.warn("OpenAI response had no token usage", attributes);
    return;
  }

  const tokens = tokenUsage(usage);
  Sentry.metrics.distribution("llm.tokens.input", tokens.inputTokens, { attributes });
  Sentry.metrics.distribution("llm.tokens.cached_input", tokens.cachedInputTokens, { attributes });
  Sentry.metrics.distribution("llm.tokens.output", tokens.outputTokens, { attributes });

  const cost = costUsd(model, tokens);
  if (cost === undefined) {
    Sentry.logger.warn("No price for this model, so its LLM cost is not recorded", attributes);
    return;
  }
  // In USD; Sentry has no currency unit.
  Sentry.metrics.distribution("llm.cost", cost, { attributes });
}

/** A model in the fallback chain answered 404, i.e. it was retired or never existed. */
export function recordModelFallback(model: string, next: string | undefined): void {
  Sentry.metrics.count("llm.model_fallback", 1, { attributes: { model } });
  Sentry.logger.warn(next ? "OpenAI model unavailable, falling back" : "OpenAI model unavailable, no fallbacks left", {
    model,
    next: next ?? "none",
  });
}
