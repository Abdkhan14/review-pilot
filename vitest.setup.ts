import { vi } from "vitest";

// Telemetry calls are spread through app code; a no-op stub keeps tests from
// needing a Sentry client. Tests that assert on telemetry import these mocks.
vi.mock("@sentry/nextjs", () => ({
  setUser: vi.fn(),
  setAttributes: vi.fn(),
  setTags: vi.fn(),
  captureException: vi.fn(),
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  metrics: { count: vi.fn(), distribution: vi.fn(), gauge: vi.fn() },
  startSpan: vi.fn((_options: unknown, callback: (span: unknown) => unknown) =>
    callback({ setAttribute: vi.fn(), setAttributes: vi.fn() }),
  ),
  withScope: vi.fn((callback: (scope: unknown) => unknown) =>
    callback({ setAttribute: vi.fn(), setAttributes: vi.fn(), setTag: vi.fn() }),
  ),
}));

// Framer Motion uses JS-driven animations. In jsdom there is no animation
// engine, so AnimatePresence never fires its exit callback and removed
// elements stay in the DOM, breaking assertions. Replace with pass-through
// wrappers so tests see the same component tree without animation timing.
vi.mock("framer-motion", () => {
  const React = require("react");

  return {
    motion: new Proxy(
      {},
      {
        get: (_: unknown, tag: string) =>
          // eslint-disable-next-line react/display-name
          React.forwardRef(
            (
              { children, ...props }: React.PropsWithChildren<object>,
              ref: React.Ref<unknown>
            ) => React.createElement(tag, { ...props, ref }, children)
          ),
      }
    ),
    AnimatePresence: ({ children }: React.PropsWithChildren) => children,
    useReducedMotion: () => false,
  };
});
