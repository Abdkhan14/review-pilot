"use client";
import { useState } from "react";
import { api } from "./api";

/** An admin ending a QR's subscription today. */
export function useCancelSubscriptionNow(qrId: string) {
  const [loading, setLoading] = useState(false);

  async function cancelNow(): Promise<boolean> {
    setLoading(true);
    try {
      await api.post(`/api/admin/businesses/${qrId}/cancel`);
      return true;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }

  return { cancelNow, loading };
}
