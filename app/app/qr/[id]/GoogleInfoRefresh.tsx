"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useUpdateQr } from "@/hooks/useUpdateQr";
import { shortDate } from "@/lib/format";

type Props = {
  id: string;
  /** ISO date Google info was last saved, or null if never. */
  detailsFetchedAt: string | null;
};

/** When the shop's Google info was last saved, with a link to fetch it again. */
export function GoogleInfoRefresh({ id, detailsFetchedAt }: Props) {
  const { updateQr, loading } = useUpdateQr(id);
  const [fetchedAt, setFetchedAt] = useState(detailsFetchedAt);

  async function refreshGoogleInfo() {
    const result = await updateQr({ refreshPlace: true });
    if (!result) {
      toast.error("Couldn't refresh Google info. Try again in a minute.");
      return;
    }
    setFetchedAt(result.detailsFetchedAt);
    toast.success("Google info refreshed");
  }

  return (
    <p className="text-sm text-zinc-500">
      {fetchedAt ? `Google info saved ${shortDate(new Date(fetchedAt))} · ` : ""}
      <button
        type="button"
        onClick={refreshGoogleInfo}
        disabled={loading}
        className="font-medium text-zinc-900 underline disabled:opacity-50"
      >
        Refresh Google info
      </button>
    </p>
  );
}
