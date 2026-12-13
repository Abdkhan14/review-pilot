import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/require-user";
import { safeCallbackUrl } from "@/lib/safe-path";
import { createPortalUrl, stripeCustomerIdOf } from "@/lib/stripe";
import { reportError } from "@/lib/telemetry/errors";

const bodySchema = z.object({ returnPath: z.string().optional() });

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;

  const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const stripeCustomerId = await stripeCustomerIdOf(db, user.id);
  if (!stripeCustomerId) {
    return NextResponse.json({ error: "no_customer" }, { status: 409 });
  }

  try {
    const url = await createPortalUrl(stripeCustomerId, safeCallbackUrl(parsed.data.returnPath));
    return NextResponse.json({ url });
  } catch (err) {
    reportError(err, "stripe", "portal");
    return NextResponse.json({ error: "stripe_failed" }, { status: 502 });
  }
}
