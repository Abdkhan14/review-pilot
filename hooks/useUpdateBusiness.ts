"use client";
import { useState } from "react";
import type { UpdateBusinessInput } from "@/lib/business-repo";
import type { CatalogItem } from "@/lib/catalog-items";
import { api } from "./api";

/** What the form sends: the server encodes the item list before it reaches the repo. */
export type UpdateBusinessRequest = Omit<UpdateBusinessInput, "catalogItems"> & { catalogItems?: CatalogItem[] };

type UpdateResult = { slug: string; tier: string };

export function useUpdateBusiness() {
  const [data, setData] = useState<UpdateResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updateBusiness(
    id: string,
    input: UpdateBusinessRequest
  ): Promise<UpdateResult | null> {
    setLoading(true);
    setError(null);
    try {
      const res = await api.patch<UpdateResult>(
        `/api/admin/businesses/${id}`,
        input
      );
      setData(res.data);
      return res.data;
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      const message = axiosErr?.response?.data?.error ?? "Something went wrong";
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }

  return { updateBusiness, data, loading, error };
}
