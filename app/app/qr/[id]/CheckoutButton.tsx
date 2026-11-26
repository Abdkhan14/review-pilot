"use client";

import { ActionButton } from "@/components/app/ActionButton";
import { useCheckout } from "@/hooks/useCheckout";
import type { PaidPlan } from "@/lib/plan";

type Props = {
  qrId: string;
  plan: PaidPlan;
  label: string;
  variant?: "default" | "outline";
  className?: string;
};

export function CheckoutButton({ qrId, plan, label, variant, className }: Props) {
  const { startCheckout } = useCheckout(qrId);
  return (
    <ActionButton
      label={label}
      busyLabel="Opening checkout…"
      action={() => startCheckout(plan)}
      failureMessage="Couldn't open checkout. You weren't charged. Try again."
      variant={variant}
      className={className}
    />
  );
}
