import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { execSync } from "child_process";
import { rmSync } from "fs";
import { PrismaClient } from "@prisma/client";

vi.mock("server-only", () => ({}));

import { DEFAULT_LIMITS } from "./settings";
import { canLogInAs, findUserDetail, isBanned, listUserSummaries } from "./admin-users";

const DB_PATH = `./prisma/test-admin-users-${Date.now()}.db`;
const DB_URL = `file:${DB_PATH}`;
const NOW = new Date("2026-12-01T12:00:00Z");
const LATER = new Date("2026-12-08T12:00:00Z");
const EARLIER = new Date("2026-11-20T12:00:00Z");
let db: PrismaClient;

beforeAll(async () => {
  execSync("npx prisma db push --force-reset --skip-generate", {
    env: { ...process.env, DATABASE_URL: DB_URL },
    stdio: "pipe",
  });
  db = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  await seed();
});

afterAll(async () => {
  await db.$disconnect();
  try {
    rmSync(DB_PATH);
  } catch {}
});

function qr(id: string, ownerId: string, plan: Record<string, unknown>) {
  return db.business.create({
    data: { id, slug: `${id}-slug`, tier: "OWNED", name: id, placeId: `ChIJ_${id}`, ownerId, ...plan },
  });
}

async function seed() {
  await db.user.create({ data: { id: "maria", name: "Maria", email: "maria@joespizza.com", createdAt: EARLIER } });
  await db.user.create({ data: { id: "sam", name: "Sam", email: "sam@bluebarber.com", banned: true } });
  await qr("pizza", "maria", { subscriptionStatus: "active" });
  await qr("uptown", "maria", { subscriptionStatus: "past_due" });
  await qr("catering", "maria", { basicPaidAt: EARLIER });
  await qr("slice", "maria", { trialStartedAt: EARLIER, trialGenerations: 5 });
  await qr("barber", "sam", { sponsoredPlan: "BASIC" });
  await db.session.createMany({
    data: [
      { id: "s1", userId: "maria", token: "t1", expiresAt: LATER, userAgent: "iPhone" },
      { id: "s2", userId: "maria", token: "t2", expiresAt: EARLIER, userAgent: "Mac" },
      { id: "s3", userId: "maria", token: "t3", expiresAt: LATER, impersonatedBy: "admin" },
    ],
  });
}

describe("listUserSummaries", () => {
  it("counts each user's QRs by the plan they're on, newest user first", async () => {
    const [sam, maria] = await listUserSummaries(db, DEFAULT_LIMITS, NOW);

    expect(maria).toMatchObject({
      email: "maria@joespizza.com",
      qrCount: 4,
      plans: [
        { plan: "assisted", count: 2 },
        { plan: "basic", count: 1 },
        { plan: "inactive", count: 1 },
      ],
      sponsored: false,
      banned: false,
    });
    expect(sam).toMatchObject({ qrCount: 1, plans: [{ plan: "basic", count: 1 }], sponsored: true, banned: true });
  });
});

describe("findUserDetail", () => {
  it("keeps only the user's own sessions that haven't expired", async () => {
    const user = await findUserDetail(db, "maria", NOW);
    expect(user?.sessions).toEqual([{ userAgent: "iPhone" }]);
  });

  it("returns null for an unknown user", async () => {
    expect(await findUserDetail(db, "nobody", NOW)).toBeNull();
  });
});

describe("isBanned", () => {
  it("treats a ban without an end as permanent and an ended ban as lifted", () => {
    expect(isBanned({ banned: true, banExpires: null }, NOW)).toBe(true);
    expect(isBanned({ banned: true, banExpires: LATER }, NOW)).toBe(true);
    expect(isBanned({ banned: true, banExpires: EARLIER }, NOW)).toBe(false);
    expect(isBanned({ banned: false, banExpires: null }, NOW)).toBe(false);
  });
});

describe("canLogInAs", () => {
  it("allows only users who aren't banned or admins", () => {
    expect(canLogInAs({ banned: false, role: "user" })).toBe(true);
    expect(canLogInAs({ banned: true, role: "user" })).toBe(false);
    expect(canLogInAs({ banned: false, role: "admin" })).toBe(false);
  });
});
