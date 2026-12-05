import "server-only";
import * as Sentry from "@sentry/nextjs";

/** The external service an error came from. */
export type ErrorArea = "stripe" | "places" | "openai";

/**
 * Reports an error the caller turns into a response itself, so it never reaches
 * Next's error handler. Keeps the console line for local dev.
 */
export function reportError(err: unknown, area: ErrorArea, action: string): void {
  console.error(`[${area}] ${action} failed`, err);
  Sentry.captureException(err, { tags: { "error.area": area, "error.action": action } });
}
