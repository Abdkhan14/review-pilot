import type { Business } from "@prisma/client";
import type { Plan } from "@/lib/plan";
import type { SessionUser } from "@/lib/session";

/** Key/value context attached to Sentry spans, logs, metrics and errors. */
export type TelemetryAttributes = Record<string, string | number | boolean>;

/** Which scan flow a request belongs to: owned QRs, admin-made businesses, or the landing demo. */
export type ScanSurface = "q" | "b" | "demo";

type BusinessFields = Pick<Business, "id" | "slug" | "name" | "tier" | "ownerId">;

type DemoSessionFields = { id: string; placeId: string; place: { name: string } };

/** Vercel's geo headers. Absent locally and outside Vercel. */
const GEO_HEADERS = {
  "geo.country": "x-vercel-ip-country",
  "geo.region": "x-vercel-ip-country-region",
  "geo.city": "x-vercel-ip-city",
} as const;

function compact(attributes: Record<string, string | number | boolean | null | undefined>): TelemetryAttributes {
  return Object.fromEntries(
    Object.entries(attributes).filter((entry): entry is [string, string | number | boolean] => entry[1] != null),
  );
}

/** Vercel URL-encodes the city header, e.g. "S%C3%A3o%20Paulo". */
function decodeHeader(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function userAttributes(user: SessionUser): TelemetryAttributes {
  return compact({ "user.role": user.role ?? "user", "user.impersonated_by": user.impersonatedBy });
}

export function businessAttributes(business: BusinessFields, plan?: Plan): TelemetryAttributes {
  return compact({
    "business.id": business.id,
    "business.slug": business.slug,
    "business.name": business.name,
    "business.tier": business.tier,
    "business.owner_id": business.ownerId,
    "business.plan": plan,
  });
}

export function demoAttributes(session: DemoSessionFields): TelemetryAttributes {
  return {
    "demo.session_id": session.id,
    "demo.place_id": session.placeId,
    "demo.place_name": session.place.name,
  };
}

export function geoAttributes(headers: Headers): TelemetryAttributes {
  return compact(
    Object.fromEntries(
      Object.entries(GEO_HEADERS).map(([key, header]) => {
        const value = headers.get(header);
        return [key, value ? decodeHeader(value) : undefined];
      }),
    ),
  );
}

export function scanAttributes(surface: ScanSurface, testing: boolean): TelemetryAttributes {
  return { "scan.surface": surface, "scan.testing": testing };
}
