"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will be lost, one line each. */
  consequences: string[];
  /** The text the user must type to enable the confirm button; matched ignoring case. */
  confirmText: string;
  confirmLabel: string;
  cancelLabel: string;
  busy: boolean;
  onConfirm: () => void;
};

/** A destructive confirmation that only enables its button once the user types `confirmText`. */
export function TypedConfirmDialog({
  open,
  onOpenChange,
  title,
  consequences,
  confirmText,
  confirmLabel,
  cancelLabel,
  busy,
  onConfirm,
}: Props) {
  const [typed, setTyped] = useState("");
  const confirmed = typed.trim().toLowerCase() === confirmText.trim().toLowerCase();

  function changeOpen(next: boolean) {
    setTyped("");
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription asChild>
          <ul className="flex flex-col gap-1">
            {consequences.map((line) => (
              <li key={line}>· {line}</li>
            ))}
          </ul>
        </DialogDescription>
        <label className="flex flex-col gap-2 text-sm font-medium text-zinc-900">
          Type {confirmText} to confirm
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </label>
        <div className="flex justify-end gap-3">
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              {cancelLabel}
            </Button>
          </DialogClose>
          <Button size="lg" className="bg-red-700 hover:bg-red-800" disabled={!confirmed || busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
