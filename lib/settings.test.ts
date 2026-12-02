import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execSync } from "child_process";
import { PrismaClient } from "@prisma/client";
import { rmSync } from "fs";
import { getLimits, handoffCap, listSettings, saveSettings, DEFAULT_LIMITS } from "./settings";

const DB_PATH = `./prisma/test-settings-${Date.now()}.db`;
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

describe("getLimits", () => {
  it("returns all default values when AppSetting table is empty", async () => {
    const limits = await getLimits(db);
    expect(limits).toEqual(DEFAULT_LIMITS);
  });

  it("trial.generationLimit defaults to 5", async () => {
    const limits = await getLimits(db);
    expect(limits["trial.generationLimit"]).toBe(5);
  });

  it("demo.generationsPerPlace defaults to 5", async () => {
    const limits = await getLimits(db);
    expect(limits["demo.generationsPerPlace"]).toBe(5);
  });

  it("overrides a single key when stored in the database", async () => {
    await db.appSetting.upsert({
      where: { key: "assisted.dailyHandoffLimit" },
      create: { key: "assisted.dailyHandoffLimit", value: "10" },
      update: { value: "10" },
    });

    const limits = await getLimits(db);
    expect(limits["assisted.dailyHandoffLimit"]).toBe(10);
    // Other keys remain at their defaults.
    expect(limits["trial.generationLimit"]).toBe(DEFAULT_LIMITS["trial.generationLimit"]);
  });

  it("falls back to default when stored value is non-numeric", async () => {
    await db.appSetting.upsert({
      where: { key: "demo.dailyGenerations" },
      create: { key: "demo.dailyGenerations", value: "not-a-number" },
      update: { value: "not-a-number" },
    });

    const limits = await getLimits(db);
    expect(limits["demo.dailyGenerations"]).toBe(DEFAULT_LIMITS["demo.dailyGenerations"]);
  });
});

describe("handoffCap", () => {
  const limits = { ...DEFAULT_LIMITS, "assisted.dailyHandoffLimit": 8 };

  it("uses the global setting when the QR has no override", () => {
    expect(handoffCap({ dailyHandoffLimit: null, limitsDisabled: false }, limits)).toBe(8);
  });

  it("uses the QR's own limit when set", () => {
    expect(handoffCap({ dailyHandoffLimit: 10, limitsDisabled: false }, limits)).toBe(10);
  });

  it("is null when limits are turned off for the QR", () => {
    expect(handoffCap({ dailyHandoffLimit: 10, limitsDisabled: true }, limits)).toBeNull();
  });
});

describe("saveSettings and listSettings", () => {
  it("overrides a limit with a row, and null deletes the row to bring back the default", async () => {
    await saveSettings(db, { "trial.generationLimit": 10 });

    const changed = (await listSettings(db)).find((row) => row.key === "trial.generationLimit");
    expect(changed).toEqual({ key: "trial.generationLimit", value: 10, defaultValue: 5, changed: true });
    expect((await getLimits(db))["trial.generationLimit"]).toBe(10);

    await saveSettings(db, { "trial.generationLimit": null });

    const reset = (await listSettings(db)).find((row) => row.key === "trial.generationLimit");
    expect(reset).toEqual({ key: "trial.generationLimit", value: 5, defaultValue: 5, changed: false });
    expect(await db.appSetting.count({ where: { key: "trial.generationLimit" } })).toBe(0);
  });
});
