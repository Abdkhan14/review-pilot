"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import * as Sentry from "@sentry/nextjs";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { useDeleteAccount } from "@/hooks/useDeleteAccount";
import { usePortal } from "@/hooks/usePortal";
import { TypedConfirmDialog } from "./TypedConfirmDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Props = {
  name: string;
  email: string;
  /** Owners who've paid at least once have a card on file to manage. */
  hasPaid: boolean;
  qrCount: number;
  liveSubscriptionCount: number;
};

function deleteAccountConsequences(qrCount: number, liveSubscriptionCount: number): string[] {
  const qrs = qrCount === 1 ? "your QR code" : `all ${qrCount} of your QR codes`;
  const lines = [`This deletes ${qrs} and signs you out everywhere.`];
  if (liveSubscriptionCount > 0) {
    const subscriptions = liveSubscriptionCount === 1 ? "Your Assisted subscription is" : `${liveSubscriptionCount} Assisted subscriptions are`;
    lines.push(`${subscriptions} cancelled now, no refund.`);
  }
  lines.push("Every printed sticker will show “not found”.", "Your receipts stay available from Stripe's emails.");
  return lines;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function AccountMenu({ name, email, hasPaid, qrCount, liveSubscriptionCount }: Props) {
  const router = useRouter();
  const { openPortal } = usePortal();
  const { deleteAccount, loading: deleting } = useDeleteAccount();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function handleDeleteAccount() {
    if (!(await deleteAccount())) {
      toast.error("Couldn't delete your account. Try again.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  async function managePayment() {
    if (!(await openPortal("/app"))) toast.error("Couldn't open Stripe. Try again.");
  }

  function signOut() {
    authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          Sentry.setUser(null);
          router.push("/");
        },
      },
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-full border border-zinc-200 py-1.5 pl-1.5 pr-3.5 text-sm text-zinc-900 hover:bg-zinc-50">
        <span
          aria-hidden
          className="flex size-8 items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold"
        >
          {initials(name)}
        </span>
        {name}
        <ChevronDown className="size-4 text-zinc-500" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <p className="text-sm font-semibold">{name}</p>
          <p className="text-xs font-normal text-zinc-500">{email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {hasPaid && (
          <DropdownMenuItem onSelect={managePayment} className="justify-between">
            Payment method <span className="text-xs text-zinc-500">Stripe ↗</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={signOut}>Sign out</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setConfirmingDelete(true)} className="text-red-600 focus:text-red-700">
          Delete account…
        </DropdownMenuItem>
      </DropdownMenuContent>
      <TypedConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title="Delete your account?"
        consequences={deleteAccountConsequences(qrCount, liveSubscriptionCount)}
        confirmText="delete"
        confirmLabel="Delete account"
        cancelLabel="Cancel"
        busy={deleting}
        onConfirm={handleDeleteAccount}
      />
    </DropdownMenu>
  );
}
