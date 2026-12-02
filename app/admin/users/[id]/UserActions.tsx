"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogInAsButton } from "@/components/admin/LogInAsButton";
import { Button } from "@/components/ui/button";
import { useUserAdmin } from "@/hooks/useUserAdmin";
import { BanDialog } from "./BanDialog";
import { DeleteUserDialog, type DeletionCounts } from "./DeleteUserDialog";

type Props = {
  user: { id: string; email: string; firstName: string };
  banned: boolean;
  /** The plugin can't log in as admins, and an admin can't act on themselves. */
  isAdmin: boolean;
  isYou: boolean;
  deletion: DeletionCounts;
};

function UnbanButton({ userId }: { userId: string }) {
  const router = useRouter();
  const { unban, pending } = useUserAdmin(userId);

  async function handleUnban() {
    if (!(await unban())) {
      toast.error("Couldn't unban this user. Try again.");
      return;
    }
    toast.success("Unbanned");
    router.refresh();
  }

  return (
    <Button variant="outline" size="lg" className="flex-1" disabled={pending !== null} onClick={handleUnban}>
      Unban
    </Button>
  );
}

export function UserActions({ user, banned, isAdmin, isYou, deletion }: Props) {
  if (isYou) return null;
  return (
    <div className="flex flex-col gap-3">
      {!banned && !isAdmin && (
        <LogInAsButton userId={user.id} label={`Log in as ${user.firstName}`} className="w-full" />
      )}
      <div className="flex gap-3">
        {banned ? <UnbanButton userId={user.id} /> : <BanDialog userId={user.id} email={user.email} />}
        <DeleteUserDialog userId={user.id} email={user.email} {...deletion} />
      </div>
      {banned && <p className="text-sm text-zinc-600">“Log in as” is hidden while banned.</p>}
    </div>
  );
}
