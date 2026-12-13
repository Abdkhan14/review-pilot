import * as Sentry from "@sentry/nextjs";

export async function register() {
  // Nothing in this app runs on the edge runtime, so only the Node.js SDK is set up.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
