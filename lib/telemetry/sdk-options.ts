/** Init options shared by the browser and server Sentry SDKs. Without a DSN the SDK sends nothing. */
export const sharedSentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  // Every trace is kept so page-visit and generation totals are exact, not sampled estimates.
  tracesSampleRate: 1,
};

const REPLAY_UNMASK_ATTRIBUTE = "data-replay-unmask";

/**
 * Spread onto a container whose text is safe to show unmasked in Session Replay
 * (the public scan pages, which show only shop names and generated drafts).
 */
export const replayUnmaskProps = { [REPLAY_UNMASK_ATTRIBUTE]: "" };

export const replayUnmaskSelectors = [`[${REPLAY_UNMASK_ATTRIBUTE}]`, `[${REPLAY_UNMASK_ATTRIBUTE}] *`];
