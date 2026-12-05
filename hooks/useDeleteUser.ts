"use client";
import { useState } from "react";
import { api } from "./api";

export function useDeleteUser(id: string) {
  const [loading, setLoading] = useState(false);

  async function deleteUser(): Promise<boolean> {
    setLoading(true);
    try {
      await api.delete(`/api/admin/users/${id}`);
      return true;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }

  return { deleteUser, loading };
}
