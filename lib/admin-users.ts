import "server-only";
import type { PrismaClient, User } from "@prisma/client";
import { isViewer } from "@/lib/access";
import { effectivePlan, type Plan, type PlanFields } from "@/lib/plan";
import type { AppLimits } from "@/lib/settings";

export type PlanCount = { plan: Plan; count: number };

export type UserSummary = {
  id: string;
  email: string;
  name: string;
  joinedAt: Date;
  role: string | null;
  qrCount: number;
  plans: PlanCount[];
  sponsored: boolean;
  banned: boolean;
  tester: boolean;
};

const PLAN_ORDER: readonly Plan[] = ["assisted", "basic", "trial", "inactive"];

const PLAN_FIELDS = {
  sponsoredPlan: true,
  subscriptionStatus: true,
  cancelAtPeriodEnd: true,
  basicPaidAt: true,
  trialStartedAt: true,
  trialGenerations: true,
  trialHandoffs: true,
} as const;

/** Banned right now. The admin plugin only clears an expired ban when the user next signs in. */
export function isBanned(user: Pick<User, "banned" | "banExpires">, now: Date): boolean {
  if (!user.banned) return false;
  return user.banExpires === null || user.banExpires > now;
}

/** The admin plugin refuses to log in as an admin, and a banned user can't have a session. */
export function canLogInAs(user: { banned: boolean; role: string | null }): boolean {
  return !user.banned && user.role !== "admin";
}

function countPlans(qrs: PlanFields[], limits: AppLimits): PlanCount[] {
  const counts = new Map<Plan, number>();
  for (const qr of qrs) {
    const plan = effectivePlan(qr, limits);
    counts.set(plan, (counts.get(plan) ?? 0) + 1);
  }
  return PLAN_ORDER.filter((plan) => counts.has(plan)).map((plan) => ({ plan, count: counts.get(plan)! }));
}

async function ownedQrsByOwner(db: PrismaClient) {
  const qrs = await db.business.findMany({
    where: { ownerId: { not: null } },
    select: { ownerId: true, ...PLAN_FIELDS },
  });
  const byOwner = new Map<string, PlanFields[]>();
  for (const { ownerId, ...qr } of qrs) {
    byOwner.set(ownerId!, [...(byOwner.get(ownerId!) ?? []), qr]);
  }
  return byOwner;
}

/** Every user, newest first, with how many QRs they own and which plans those are on. */
export async function listUserSummaries(
  db: PrismaClient,
  limits: AppLimits,
  now = new Date(),
): Promise<UserSummary[]> {
  const [users, qrsByOwner] = await Promise.all([
    db.user.findMany({ orderBy: { createdAt: "desc" } }),
    ownedQrsByOwner(db),
  ]);
  return users.map((user) => {
    const qrs = qrsByOwner.get(user.id) ?? [];
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      joinedAt: user.createdAt,
      role: user.role,
      qrCount: qrs.length,
      plans: countPlans(qrs, limits),
      sponsored: qrs.some((qr) => qr.sponsoredPlan !== null),
      banned: isBanned(user, now),
      tester: isViewer(user.email),
    };
  });
}

/** One user with how they sign in and their signed-in browsers; impersonations aren't the user's own. */
export async function findUserDetail(db: PrismaClient, id: string, now = new Date()) {
  return db.user.findUnique({
    where: { id },
    include: {
      accounts: { select: { providerId: true } },
      sessions: {
        where: { expiresAt: { gt: now }, impersonatedBy: null },
        select: { userAgent: true },
      },
    },
  });
}

/** A QR owner for the admin's QR page; null when the account no longer exists. */
export async function findOwnerSummary(db: PrismaClient, ownerId: string, now = new Date()) {
  const [user, qrCount] = await Promise.all([
    db.user.findUnique({ where: { id: ownerId } }),
    db.business.count({ where: { ownerId } }),
  ]);
  if (!user) return null;
  const { id, name, email, role } = user;
  return { id, name, email, role, qrCount, banned: isBanned(user, now) };
}
