import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { execSync } from "child_process";
import { rmSync } from "fs";
import { PrismaClient } from "@prisma/client";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/stripe", () => ({ cancelSubscriptionNow: vi.fn() }));

import { cancelSubscriptionNow } from "@/lib/stripe";
import { deleteAccount, deleteQr } from "./delete-account";

const DB_PATH = `./prisma/test-delete-${Date.now()}.db`;
const DB_URL = `file:${DB_PATH}`;
let db: PrismaClient;

beforeAll(() => {
  execSync("npx prisma db push --force-reset --skip-generate", {
    env: { ...process.env, DATABASE_URL: DB_URL },
    stdio: "pipe",
  });
  db = new PrismaClient({ datasources: { db: { url: DB_URL } } });
});

afterAll(async () => {
  await db.$disconnect();
  try {
    rmSync(DB_PATH);
  } catch {}
});

beforeEach(() => vi.clearAllMocks());

async function seedQr(id: string, ownerId: string, subscription?: { id: string; status: string }) {
  return db.business.create({
    data: {
      id,
      slug: `${id}-slug`,
      tier: "OWNED",
      name: id,
      placeId: `ChIJ_${id}`,
      ownerId,
      stripeSubscriptionId: subscription?.id,
      subscriptionStatus: subscription?.status,
      handoff: { create: { count: 2, day: "2026-11-27" } },
    },
  });
}

describe("deleteQr", () => {
  it("cancels a live subscription before deleting the QR and its handoff count", async () => {
    const qr = await seedQr("live", "usr_a", { id: "sub_live", status: "active" });
    await deleteQr(db, qr);
    expect(cancelSubscriptionNow).toHaveBeenCalledWith("sub_live");
    expect(await db.business.findUnique({ where: { id: "live" } })).toBeNull();
    expect(await db.businessHandoff.findUnique({ where: { businessId: "live" } })).toBeNull();
  });

  it("doesn't touch Stripe for a subscription that already ended", async () => {
    const qr = await seedQr("ended", "usr_a", { id: "sub_ended", status: "canceled" });
    await deleteQr(db, qr);
    expect(cancelSubscriptionNow).not.toHaveBeenCalled();
  });
});

describe("deleteAccount", () => {
  it("deletes every QR, cancelling each live subscription, then the user and their sessions", async () => {
    await db.user.create({
      data: {
        id: "usr_maria",
        name: "Maria",
        email: "maria@joespizza.com",
        sessions: { create: { id: "ses_1", token: "tok_1", expiresAt: new Date(Date.now() + 86_400_000) } },
      },
    });
    await seedQr("joes", "usr_maria", { id: "sub_joes", status: "past_due" });
    await seedQr("uptown", "usr_maria");
    await seedQr("not-hers", "usr_sam", { id: "sub_sam", status: "active" });

    await deleteAccount(db, "usr_maria");

    expect(cancelSubscriptionNow).toHaveBeenCalledTimes(1);
    expect(cancelSubscriptionNow).toHaveBeenCalledWith("sub_joes");
    expect(await db.business.count({ where: { ownerId: "usr_maria" } })).toBe(0);
    expect(await db.user.findUnique({ where: { id: "usr_maria" } })).toBeNull();
    expect(await db.session.count({ where: { userId: "usr_maria" } })).toBe(0);
    expect(await db.business.findUnique({ where: { id: "not-hers" } })).not.toBeNull();
  });
});
