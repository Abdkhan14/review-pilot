"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog";

type Props = ConfirmDialogProps & {
  /** The text the user must type to enable the confirm button; matched ignoring case. */
  confirmText: string;
};

/** A destructive confirmation that only enables its button once the user types `confirmText`. */
export function TypedConfirmDialog({ confirmText, onOpenChange, ...props }: Props) {
  const [typed, setTyped] = useState("");
  const confirmed = typed.trim().toLowerCase() === confirmText.trim().toLowerCase();

  function changeOpen(next: boolean) {
    setTyped("");
    onOpenChange(next);
  }

  return (
    <ConfirmDialog {...props} onOpenChange={changeOpen} confirmDisabled={!confirmed}>
      <label className="flex flex-col gap-2 text-sm font-medium text-zinc-900">
        Type {confirmText} to confirm
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      </label>
    </ConfirmDialog>
  );
}
