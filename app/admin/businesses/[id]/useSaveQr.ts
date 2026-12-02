"use client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useUpdateBusiness } from "@/hooks/useUpdateBusiness";
import type { UpdateBusinessInput } from "@/lib/business-repo";

/** Saves admin changes to a QR, then reloads the page so every panel shows them. */
export function useSaveQr(id: string) {
  const router = useRouter();
  const { updateBusiness, loading } = useUpdateBusiness();

  async function save(input: UpdateBusinessInput, success: string): Promise<boolean> {
    const saved = (await updateBusiness(id, input)) !== null;
    if (!saved) {
      toast.error("Couldn't save. Try again.");
      return false;
    }
    toast.success(success);
    router.refresh();
    return true;
  }

  return { save, saving: loading };
}
