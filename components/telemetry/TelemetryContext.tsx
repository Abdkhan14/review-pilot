"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import type { TelemetryAttributes } from "@/lib/telemetry/attributes";

type Props = {
  /** The signed-in user, when the server knows one. */
  user?: { id: string; email: string; name: string };
  /** Context the server resolved for this page, e.g. the business being scanned. */
  attributes?: TelemetryAttributes;
};

/** Gives the browser SDK the context the server already resolved, so replays, page loads and browser errors carry it. */
export function TelemetryContext({ user, attributes }: Props) {
  useEffect(() => {
    if (user) Sentry.setUser({ id: user.id, email: user.email, username: user.name });
  }, [user]);

  useEffect(() => {
    if (!attributes) return;
    Sentry.setAttributes(attributes);
    Sentry.setTags(attributes);
  }, [attributes]);

  return null;
}
