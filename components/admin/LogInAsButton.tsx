"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUserAdmin } from "@/hooks/useUserAdmin";

type Props = { userId: string; label: string; className?: string };

/** Signs the admin in as this user and opens their app; the app shows a banner to stop. */
export function LogInAsButton({ userId, label, className }: Props) {
  const router = useRouter();
  const { impersonate, pending } = useUserAdmin(userId);

  async function handleClick() {
    if (!(await impersonate())) {
      toast.error("Couldn't log in as this user. Try again.");
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <Button size="lg" className={className} disabled={pending !== null} onClick={handleClick}>
      {pending ? "Logging in…" : label}
    </Button>
  );
}
