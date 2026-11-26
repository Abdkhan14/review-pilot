import "server-only";
import type { Business, PrismaClient } from "@prisma/client";
import { remove } from "@/lib/business-repo";
import { cancelSubscriptionNow } from "@/lib/stripe";

type DeletableQr = Pick<Business, "id" | "stripeSubscriptionId" | "subscriptionStatus">;

const ENDED_STATUSES = new Set(["canceled", "incomplete_expired"]);

/** Cancels the QR's subscription now (no refund) so it stops billing, then deletes the QR. */
export async function deleteQr(db: PrismaClient, qr: DeletableQr): Promise<void> {
  if (qr.stripeSubscriptionId && !ENDED_STATUSES.has(qr.subscriptionStatus ?? "")) {
    await cancelSubscriptionNow(qr.stripeSubscriptionId);
  }
  await remove(db, qr.id);
}

/** Deletes every QR the user owns, cancelling their subscriptions, then the user with their sessions. */
export async function deleteAccount(db: PrismaClient, userId: string): Promise<void> {
  const qrs = await db.business.findMany({
    where: { ownerId: userId },
    select: { id: true, stripeSubscriptionId: true, subscriptionStatus: true },
  });
  for (const qr of qrs) await deleteQr(db, qr);
  await db.user.delete({ where: { id: userId } });
}
