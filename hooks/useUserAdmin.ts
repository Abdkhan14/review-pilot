"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Action = "impersonate" | "stopImpersonating" | "ban" | "unban";

/** Admin actions on one user's account, through Better Auth's admin plugin. Each resolves to whether it worked. */
export function useUserAdmin(userId: string) {
  const [pending, setPending] = useState<Action | null>(null);

  async function run(action: Action, call: () => Promise<{ error: unknown }>): Promise<boolean> {
    setPending(action);
    try {
      const { error } = await call();
      return !error;
    } catch {
      return false;
    } finally {
      setPending(null);
    }
  }

  return {
    impersonate: () => run("impersonate", () => authClient.admin.impersonateUser({ userId })),
    stopImpersonating: () => run("stopImpersonating", () => authClient.admin.stopImpersonating()),
    /** A null `expiresInSeconds` bans for good. */
    ban: (reason: string, expiresInSeconds: number | null) =>
      run("ban", () =>
        authClient.admin.banUser({ userId, banReason: reason, banExpiresIn: expiresInSeconds ?? undefined }),
      ),
    unban: () => run("unban", () => authClient.admin.unbanUser({ userId })),
    pending,
  };
}
