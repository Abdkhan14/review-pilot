import type { Business, PrismaClient } from "@prisma/client";
import { DAILY_HANDOFF_LIMIT } from "@/lib/handoff";

export type AppLimits = {
  "assisted.dailyHandoffLimit": number;
  "trial.generationLimit": number;
  "trial.handoffLimit": number;
  "demo.generationsPerPlace": number;
  "demo.createsPerIpPerDay": number;
  "demo.dailyGenerations": number;
};

export const DEFAULT_LIMITS: AppLimits = {
  "assisted.dailyHandoffLimit": DAILY_HANDOFF_LIMIT,
  "trial.generationLimit": 5,
  "trial.handoffLimit": 2,
  "demo.generationsPerPlace": 5,
  "demo.createsPerIpPerDay": 5,
  "demo.dailyGenerations": 200,
};

export type LimitKey = keyof AppLimits;

export const LIMIT_KEYS = Object.keys(DEFAULT_LIMITS) as [LimitKey, ...LimitKey[]];

/** The limits an AppSetting row overrides; rows that aren't a number are ignored. */
async function readOverrides(db: PrismaClient): Promise<Partial<AppLimits>> {
  const rows = await db.appSetting.findMany({ where: { key: { in: LIMIT_KEYS } } });
  return Object.fromEntries(
    rows.map((r) => [r.key, Number(r.value)]).filter(([, value]) => Number.isFinite(value)),
  );
}

/** Load all six runtime limit settings, falling back to defaults. */
export async function getLimits(db: PrismaClient): Promise<AppLimits> {
  return { ...DEFAULT_LIMITS, ...(await readOverrides(db)) };
}

export type SettingRow = {
  key: LimitKey;
  value: number;
  defaultValue: number;
  /** An AppSetting row overrides the code default. */
  changed: boolean;
};

/** Every limit with its current value next to its code default. */
export async function listSettings(db: PrismaClient): Promise<SettingRow[]> {
  const overrides = await readOverrides(db);
  return LIMIT_KEYS.map((key) => ({
    key,
    value: overrides[key] ?? DEFAULT_LIMITS[key],
    defaultValue: DEFAULT_LIMITS[key],
    changed: key in overrides,
  }));
}

/** Saves new values in one transaction; null deletes the row so the code default applies again. */
export async function saveSettings(
  db: PrismaClient,
  changes: Partial<Record<LimitKey, number | null>>,
): Promise<void> {
  await db.$transaction(
    Object.entries(changes).map(([key, value]) =>
      value === null
        ? db.appSetting.deleteMany({ where: { key } })
        : db.appSetting.upsert({
            where: { key },
            create: { key, value: String(value) },
            update: { value: String(value) },
          }),
    ),
  );
}

/**
 * A QR's daily handoff cap: its own override, else the global setting.
 * Null means the cap is turned off for this QR.
 */
export function handoffCap(
  business: Pick<Business, "dailyHandoffLimit" | "limitsDisabled">,
  limits: AppLimits,
): number | null {
  if (business.limitsDisabled) return null;
  return business.dailyHandoffLimit ?? limits["assisted.dailyHandoffLimit"];
}
