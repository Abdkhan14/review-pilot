"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ActionButton } from "@/components/app/ActionButton";
import { useSubscription } from "@/hooks/useSubscription";

export function ResumeButton({ qrId }: { qrId: string }) {
  const router = useRouter();
  const { resume } = useSubscription(qrId);
  return (
    <ActionButton
      label="Resume Assisted"
      busyLabel="Resuming…"
      action={resume}
      failureMessage="Couldn't resume Assisted. Try again."
      onSuccess={() => {
        toast.success("Assisted resumed");
        router.refresh();
      }}
      className="w-full"
    />
  );
}
