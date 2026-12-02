"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen, one line each. */
  consequences: string[];
  confirmLabel: string;
  cancelLabel: string;
  busy: boolean;
  onConfirm: () => void;
};

type Props = ConfirmDialogProps & {
  confirmDisabled?: boolean;
  /** Extra content between the consequences and the buttons. */
  children?: React.ReactNode;
};

/** A destructive confirmation that lists what will happen before the red confirm button. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  consequences,
  confirmLabel,
  cancelLabel,
  busy,
  onConfirm,
  confirmDisabled = false,
  children,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription asChild>
          <ul className="flex flex-col gap-1">
            {consequences.map((line) => (
              <li key={line}>· {line}</li>
            ))}
          </ul>
        </DialogDescription>
        {children}
        <div className="flex justify-end gap-3">
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              {cancelLabel}
            </Button>
          </DialogClose>
          <Button size="lg" className="bg-red-700 hover:bg-red-800" disabled={confirmDisabled || busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
