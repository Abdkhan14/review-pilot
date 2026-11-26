"use client";
import { api } from "./api";

/** Sends the browser to Stripe's portal, where the owner changes their card. */
export function usePortal() {
  async function openPortal(returnPath: string): Promise<boolean> {
    try {
      const res = await api.post<{ url: string }>("/api/app/billing/portal", { returnPath });
      window.location.assign(res.data.url);
      return true;
    } catch {
      return false;
    }
  }

  return { openPortal };
}
