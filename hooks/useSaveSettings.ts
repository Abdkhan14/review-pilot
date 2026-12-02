"use client";
import { useState } from "react";
import type { LimitKey } from "@/lib/settings";
import { api } from "./api";

/** Saves global limits; a null value resets that limit to its default. */
export function useSaveSettings() {
  const [saving, setSaving] = useState(false);

  async function saveSettings(changes: Partial<Record<LimitKey, number | null>>): Promise<boolean> {
    setSaving(true);
    try {
      await api.patch("/api/admin/settings", changes);
      return true;
    } catch {
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { saveSettings, saving };
}
