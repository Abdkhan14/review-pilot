"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  label: string;
  busyLabel: string;
  /** Resolves false when it failed; the button then shows `failureMessage` and re-enables. */
  action: () => Promise<boolean>;
  failureMessage: string;
  onSuccess?: () => void;
  variant?: "default" | "outline" | "ghost";
  className?: string;
};

/**
 * A button for one async action. It stays busy after success because every
 * caller then leaves the page or refreshes it, which replaces the button.
 */
export function ActionButton({ label, busyLabel, action, failureMessage, onSuccess, variant, className }: Props) {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    if (await action()) {
      onSuccess?.();
      return;
    }
    setBusy(false);
    toast.error(failureMessage);
  }

  return (
    <Button variant={variant} size="lg" className={className} disabled={busy} onClick={handleClick}>
      {busy ? busyLabel : label}
    </Button>
  );
}
