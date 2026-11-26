"use client";

import { ActionButton } from "@/components/app/ActionButton";
import { usePortal } from "@/hooks/usePortal";

type Props = {
  label: string;
  returnPath: string;
  variant?: "default" | "outline" | "ghost";
  className?: string;
};

export function PortalButton({ label, returnPath, variant, className }: Props) {
  const { openPortal } = usePortal();
  return (
    <ActionButton
      label={label}
      busyLabel="Opening Stripe…"
      action={() => openPortal(returnPath)}
      failureMessage="Couldn't open Stripe. Try again."
      variant={variant}
      className={className}
    />
  );
}
