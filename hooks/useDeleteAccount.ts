"use client";
import { useState } from "react";
import { api } from "./api";

export function useDeleteAccount() {
  const [loading, setLoading] = useState(false);

  async function deleteAccount(): Promise<boolean> {
    setLoading(true);
    try {
      await api.delete("/api/app/account");
      return true;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }

  return { deleteAccount, loading };
}
