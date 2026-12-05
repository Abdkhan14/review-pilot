"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useUserAdmin } from "@/hooks/useUserAdmin";

type Props = { userId: string; email: string };

/** Shown on every owner page while an admin is logged in as the owner. */
export function ImpersonationBanner({ userId, email }: Props) {
  const router = useRouter();
  const { stopImpersonating, pending } = useUserAdmin(userId);

  async function handleStop() {
    if (!(await stopImpersonating())) {
      toast.error("Couldn't return to your admin account. Try again.");
      return;
    }
    router.push(`/admin/users/${userId}`);
    router.refresh();
  }

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 bg-amber-700 px-5 py-2.5 text-sm text-white">
      <p>You&apos;re logged in as {email}. Anything you do happens on their account.</p>
      <button
        type="button"
        onClick={handleStop}
        disabled={pending !== null}
        className="rounded-md border border-white/80 px-3.5 py-1.5 font-medium hover:bg-white/10 disabled:opacity-50"
      >
        {pending ? "Returning…" : "Stop and return to admin"}
      </button>
    </div>
  );
}
