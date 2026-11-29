"use client";
import type { PaidPlan } from "@/lib/plan";
import { api } from "./api";

/** Starts Stripe Checkout for a plan on one QR and sends the browser there. */
export function useCheckout(qrId: string) {
  async function startCheckout(plan: PaidPlan): Promise<boolean> {
    try {
      const res = await api.post<{ checkoutUrl: string }>(`/api/app/qr/${qrId}/checkout`, { plan });
      window.location.assign(res.data.checkoutUrl);
      return true;
    } catch {
      return false;
    }
  }

  return { startCheckout };
}
