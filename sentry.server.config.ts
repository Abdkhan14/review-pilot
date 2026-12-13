import * as Sentry from "@sentry/nextjs";
import { sharedSentryOptions } from "./lib/telemetry/sdk-options";

Sentry.init({
  ...sharedSentryOptions,
  integrations: [
    // Answers the browser's same-origin tunnel requests so ad blockers don't drop them.
    Sentry.serveTunnelIntegration(),
    Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
  ],
});
