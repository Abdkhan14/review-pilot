import "server-only";
import * as Sentry from "@sentry/nextjs";
import type Stripe from "stripe";
import type { Plan } from "@/lib/plan";
import type { SessionUser } from "@/lib/session";
import { businessAttributes, geoAttributes, userAttributes, type TelemetryAttributes } from "./attributes";

/**
 * Attaches context to everything Sentry records for the rest of the current request.
 * Attributes reach spans, logs and metrics; tags carry the same values onto errors.
 */
export function bindAttributes(attributes: TelemetryAttributes): void {
  Sentry.setAttributes(attributes);
  Sentry.setTags(attributes);
}

export function identifyUser(user: SessionUser, headers: Headers): void {
  Sentry.setUser({ id: user.id, email: user.email, username: user.name });
  bindAttributes({ ...userAttributes(user), ...geoAttributes(headers) });
}

export function bindBusiness(business: Parameters<typeof businessAttributes>[0], plan?: Plan): void {
  bindAttributes(businessAttributes(business, plan));
}

export function bindStripeEvent(event: Stripe.Event): void {
  bindAttributes({ "stripe.event_type": event.type, "stripe.event_id": event.id });
}
