"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useCancelSubscriptionNow } from "@/hooks/useCancelSubscriptionNow";
import type { Plan } from "@/lib/plan";

const AFTERWARDS: Record<Plan, string> = {
  assisted: "Stays on sponsored Assisted.",
  basic: "Falls back to Basic.",
  trial: "Goes back to its trial.",
  inactive: "This QR goes inactive.",
};

type Props = {
  qrId: string;
  /** The plan the QR is on once the subscription has ended. */
  planAfterwards: Plan;
};

export function CancelNowButton({ qrId, planAfterwards }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { cancelNow, loading } = useCancelSubscriptionNow(qrId);
  const afterwards = AFTERWARDS[planAfterwards];

  async function handleCancel() {
    if (!(await cancelNow())) {
      toast.error("Couldn't cancel the subscription. Try again.");
      return;
    }
    setOpen(false);
    toast.success("Subscription cancelled");
    router.refresh();
  }

  return (
    <>
      <Button
        variant="outline"
        className="w-full border-red-200 text-red-700 hover:bg-red-50"
        onClick={() => setOpen(true)}
      >
        Cancel subscription now
      </Button>
      <p className="text-xs text-zinc-500">
        Ends it today, no refund. {afterwards} To cancel at period end, log in as the owner.
      </p>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Cancel immediately?"
        consequences={["The subscriber loses Assisted today, with no refund.", afterwards]}
        confirmLabel="Cancel now"
        cancelLabel="Keep it"
        busy={loading}
        onConfirm={handleCancel}
      />
    </>
  );
}
