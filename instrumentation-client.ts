import * as Sentry from "@sentry/nextjs";
import { replayUnmaskSelectors, sharedSentryOptions } from "./lib/telemetry/sdk-options";

Sentry.init({
  ...sharedSentryOptions,
  tunnel: true,
  integrations: [
    Sentry.replayIntegration({ unmask: replayUnmaskSelectors }),
    // Turns failed fetch/XHR calls (axios in hooks/api.ts) into errors with the request attached.
    Sentry.httpClientIntegration(),
  ],
  replaysSessionSampleRate: 1,
  replaysOnErrorSampleRate: 1,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
