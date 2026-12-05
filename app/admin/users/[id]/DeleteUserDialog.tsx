"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useDeleteUser } from "@/hooks/useDeleteUser";
import { countOf } from "@/lib/format";

export type DeletionCounts = { qrCount: number; liveSubscriptionCount: number };

type Props = DeletionCounts & { userId: string; email: string };

function consequences({ qrCount, liveSubscriptionCount }: DeletionCounts): string[] {
  const lines: string[] = [];
  if (liveSubscriptionCount > 0) lines.push(`Cancels ${countOf(liveSubscriptionCount, "subscription")} now, no refund`);
  if (qrCount > 0) lines.push(`Deletes ${countOf(qrCount, "QR")}; stickers show “not found”`);
  lines.push("Signs them out everywhere", "Demo usage for their shops stays");
  return lines;
}

export function DeleteUserDialog({ userId, email, ...counts }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { deleteUser, loading } = useDeleteUser(userId);

  async function handleDelete() {
    if (!(await deleteUser())) {
      toast.error("Couldn't delete this account. Try again.");
      return;
    }
    toast.success(`Deleted ${email}`);
    router.push("/admin/users");
    router.refresh();
  }

  return (
    <>
      <Button
        variant="outline"
        size="lg"
        className="flex-1 border-red-200 text-red-700 hover:bg-red-50"
        onClick={() => setOpen(true)}
      >
        Delete account…
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Delete ${email}?`}
        consequences={consequences(counts)}
        confirmLabel="Delete account"
        cancelLabel="Cancel"
        busy={loading}
        onConfirm={handleDelete}
      />
    </>
  );
}
