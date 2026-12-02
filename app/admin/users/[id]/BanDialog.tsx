"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useUserAdmin } from "@/hooks/useUserAdmin";

const DAY_SECONDS = 24 * 60 * 60;

/** How long a ban lasts; null is for good. */
export const BAN_DURATIONS = [
  { label: "Forever", seconds: null },
  { label: "1 day", seconds: DAY_SECONDS },
  { label: "7 days", seconds: 7 * DAY_SECONDS },
  { label: "30 days", seconds: 30 * DAY_SECONDS },
] as const;

const FIELD_LABEL = "flex flex-col gap-2 text-sm font-medium text-zinc-900";

type Props = { userId: string; email: string };

export function BanDialog({ userId, email }: Props) {
  const router = useRouter();
  const { ban, pending } = useUserAdmin(userId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [durationIndex, setDurationIndex] = useState(0);

  async function handleBan() {
    if (!(await ban(reason.trim(), BAN_DURATIONS[durationIndex].seconds))) {
      toast.error("Couldn't ban this user. Try again.");
      return;
    }
    setOpen(false);
    toast.success(`Banned ${email}`);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg" className="flex-1">
          Ban…
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Ban {email}?</DialogTitle>
        <label className={FIELD_LABEL}>
          Reason
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. chargeback abuse" />
        </label>
        <label className={FIELD_LABEL}>
          How long
          <select
            value={durationIndex}
            onChange={(e) => setDurationIndex(Number(e.target.value))}
            className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm font-normal"
          >
            {BAN_DURATIONS.map((duration, index) => (
              <option key={duration.label} value={index}>
                {duration.label}
              </option>
            ))}
          </select>
        </label>
        <DialogDescription>
          Signs them out everywhere. Subscriptions keep running; cancel them from each QR.
        </DialogDescription>
        <div className="flex justify-end gap-3">
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Cancel
            </Button>
          </DialogClose>
          <Button size="lg" disabled={!reason.trim() || pending !== null} onClick={handleBan}>
            Ban user
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
