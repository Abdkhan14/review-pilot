"use client";
import { useState } from "react";
import { api } from "./api";

/** Schedules or undoes the end of a QR's Assisted subscription. */
export function useSubscription(qrId: string) {
  const [loading, setLoading] = useState(false);

  async function update(cancelAtPeriodEnd: boolean): Promise<boolean> {
    setLoading(true);
    try {
      await api.post(`/api/app/qr/${qrId}/subscription`, { cancelAtPeriodEnd });
      return true;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }

  return {
    cancelAtPeriodEnd: () => update(true),
    resume: () => update(false),
    loading,
  };
}
