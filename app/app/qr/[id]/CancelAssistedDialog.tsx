"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSubscription } from "@/hooks/useSubscription";

type Props = {
  qrId: string;
  qrName: string;
  /** When the paid month ends, e.g. "Dec 20". */
  endsOn: string;
  fallsBackToBasic: boolean;
};

export function CancelAssistedDialog({ qrId, qrName, endsOn, fallsBackToBasic }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { cancelAtPeriodEnd, loading } = useSubscription(qrId);
  const afterwards = fallsBackToBasic
    ? "scans fall back to Basic and go straight to Google"
    : "this QR goes inactive";

  async function handleCancel() {
    if (!(await cancelAtPeriodEnd())) {
      toast.error("Couldn't cancel Assisted. Try again.");
      return;
    }
    setOpen(false);
    toast.success(`Assisted will end on ${endsOn}`);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg">
          Cancel Assisted
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel Assisted for {qrName}?</DialogTitle>
        <DialogDescription>
          It keeps working until {endsOn}, then {afterwards}. No refund for the rest of this month. You
          can resume any time before {endsOn}.
        </DialogDescription>
        <div className="flex justify-end gap-3">
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Keep Assisted
            </Button>
          </DialogClose>
          <Button size="lg" disabled={loading} onClick={handleCancel}>
            Cancel at {endsOn}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
