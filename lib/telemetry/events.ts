import "server-only";
import * as Sentry from "@sentry/nextjs";
import type { ScanOutcome } from "@/lib/plan";

type RouteHandler<A extends unknown[]> = (...args: A) => Promise<Response>;

/** HTTP status a route returns → the outcome it means for the product. */
type Outcomes = Record<number, string>;

const GENERATION_OUTCOMES: Outcomes = {
  200: "success",
  403: "not_allowed",
  404: "not_found",
  409: "capped",
  410: "expired",
  429: "rate_limited",
  500: "generation_failed",
  503: "busy",
};

const HANDOFF_OUTCOMES: Outcomes = {
  204: "counted",
  403: "not_allowed",
  404: "not_found",
  429: "capped",
};

/** The handler threw instead of answering. */
const THREW = "error";

/** Wraps a route so each request counts once under `metric`, with its outcome and duration. */
function trackOutcome<A extends unknown[]>(metric: string, outcomes: Outcomes, handler: RouteHandler<A>): RouteHandler<A> {
  return async (...args) => {
    const startedAt = performance.now();
    let outcome = THREW;
    try {
      const response = await handler(...args);
      outcome = outcomes[response.status] ?? `http_${response.status}`;
      return response;
    } finally {
      const attributes = { outcome };
      Sentry.metrics.count(metric, 1, { attributes });
      Sentry.metrics.distribution(`${metric}.duration`, performance.now() - startedAt, {
        unit: "millisecond",
        attributes,
      });
    }
  };
}

/** Counts a draft-generation request (`review.generation`) and how long the customer waited for it. */
export function trackGeneration<A extends unknown[]>(handler: RouteHandler<A>): RouteHandler<A> {
  return trackOutcome("review.generation", GENERATION_OUTCOMES, handler);
}

/** Counts a handoff to Google Reviews (`review.handoff`). */
export function trackHandoff<A extends unknown[]>(handler: RouteHandler<A>): RouteHandler<A> {
  return trackOutcome("review.handoff", HANDOFF_OUTCOMES, handler);
}

/** Counts a scan page view by what the customer was shown. A test scan by the owner or an admin is "test". */
export function recordScan(outcome: ScanOutcome | "test"): void {
  Sentry.metrics.count("qr.scan", 1, { attributes: { outcome } });
}

/** Whether the humanize pass kept its edit, or why it fell back to the original draft. */
export type EditOutcome = "edited" | "api-error" | "empty-text" | "non-json" | "sent-over-limit" | "dropped-item";

export function recordEditOutcome(outcome: EditOutcome): void {
  Sentry.metrics.count("review.edit", 1, { attributes: { outcome } });
}
