"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { api } from "@/hooks/api";
import type { PaidPlan } from "@/lib/plan";

export type CheckoutReturn = "success" | "cancelled" | "failed";

type Props = {
  qrId: string;
  checkout: CheckoutReturn;
  /** The plan bought; needed to confirm a successful checkout. */
  plan: PaidPlan | null;
  qrInactive: boolean;
};

type Phase =
  | { kind: "confirming" | "confirmed"; plan: PaidPlan }
  | { kind: "slow" | "cancelled" | "failed" };

const POLL_MS = 2_000;
const GIVE_UP_MS = 30_000;
const PLAN_NAMES: Record<PaidPlan, string> = { basic: "Basic", assisted: "Assisted" };
const CONFIRMED_NEXT_STEP: Record<PaidPlan, string> = {
  basic: "Download your QR below and print it.",
  assisted: "Customers now get drafts when they scan.",
};

async function isPaid(qrId: string, plan: PaidPlan): Promise<boolean> {
  try {
    const { data } = await api.get<{ basicPaid: boolean; assistedActive: boolean }>(`/api/app/qr/${qrId}`);
    return plan === "basic" ? data.basicPaid : data.assistedActive;
  } catch {
    return false;
  }
}

type Message = { variant: "default" | "success" | "warning" | "destructive"; title: string; body: string };

function messageFor(phase: Phase, qrInactive: boolean): Message {
  switch (phase.kind) {
    case "confirming":
      return {
        variant: "default",
        title: "Confirming your payment…",
        body: "Paid, waiting on Stripe to confirm. This usually takes a few seconds. The page updates on its own.",
      };
    case "confirmed":
      return { variant: "success", title: `${PLAN_NAMES[phase.plan]} is active`, body: CONFIRMED_NEXT_STEP[phase.plan] };
    case "slow":
      return {
        variant: "default",
        title: "Still confirming your payment",
        body: "Stripe hasn't confirmed it yet. Refresh in a minute; you won't be charged twice.",
      };
    case "cancelled":
      return {
        variant: "warning",
        title: "Checkout cancelled",
        body: qrInactive ? "Your QR is saved but not active yet. Pick a plan when you're ready." : "Nothing was charged.",
      };
    case "failed":
      return { variant: "destructive", title: "Couldn't open checkout", body: "You weren't charged. Try again below." };
  }
}

function initialPhase(checkout: CheckoutReturn, plan: PaidPlan | null): Phase {
  if (checkout !== "success") return { kind: checkout };
  return plan ? { kind: "confirming", plan } : { kind: "slow" };
}

/**
 * The banner shown when Stripe sends the owner back. A successful checkout is
 * only confirmed once the webhook has recorded the payment, so this polls for it.
 */
export function CheckoutStatus({ qrId, checkout, plan, qrInactive }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(() => initialPhase(checkout, plan));

  useEffect(() => {
    if (phase.kind !== "confirming") return;
    const { plan: bought } = phase;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    async function check() {
      const paid = await isPaid(qrId, bought);
      if (stopped) return;
      if (paid) {
        setPhase({ kind: "confirmed", plan: bought });
        router.refresh();
      } else if (Date.now() - startedAt >= GIVE_UP_MS) {
        setPhase({ kind: "slow" });
      } else {
        timer = setTimeout(check, POLL_MS);
      }
    }
    check();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [phase, qrId, router]);

  const { variant, title, body } = messageFor(phase, qrInactive);
  return (
    <Alert variant={variant}>
      <p className="font-semibold">{title}</p>
      <p>{body}</p>
    </Alert>
  );
}
