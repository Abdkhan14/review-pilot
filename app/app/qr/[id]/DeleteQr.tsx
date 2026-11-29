"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TypedConfirmDialog } from "@/components/app/TypedConfirmDialog";
import { useDeleteQr } from "@/hooks/useDeleteQr";

type Props = {
  id: string;
  name: string;
  /** What deleting loses, one line each, e.g. "Assisted is cancelled now, with no refund." */
  consequences: string[];
};

export function DeleteQr({ id, name, consequences }: Props) {
  const router = useRouter();
  const { deleteQr, loading } = useDeleteQr(id);
  const [open, setOpen] = useState(false);

  async function handleDelete() {
    if (!(await deleteQr())) {
      toast.error("Couldn't delete the QR. Try again.");
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-white p-6">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900">Delete this QR</h2>
        <p className="mt-1 text-sm text-zinc-600">{consequences.join(" ")}</p>
      </div>
      <Button
        variant="outline"
        size="lg"
        className="border-red-200 text-red-700 hover:bg-red-50"
        onClick={() => setOpen(true)}
      >
        Delete QR…
      </Button>
      <TypedConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Delete the ${name} QR?`}
        consequences={consequences}
        confirmText={name}
        confirmLabel="Delete QR"
        cancelLabel="Keep it"
        busy={loading}
        onConfirm={handleDelete}
      />
    </section>
  );
}
