import { headers } from "next/headers";
import { db } from "@/lib/db";
import { listUserSummaries } from "@/lib/admin-users";
import { shortDate } from "@/lib/format";
import { getSessionUser } from "@/lib/session";
import { getLimits } from "@/lib/settings";
import { UserList } from "./UserList";

/** Do not prerender — users sign up and change plans after deploy. */
export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [me, limits] = await Promise.all([getSessionUser(await headers()), getLimits(db)]);
  const users = await listUserSummaries(db, limits);

  return (
    <main className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold text-zinc-900">Users</h1>
        <span className="text-sm text-zinc-600">{users.length} total</span>
      </div>
      <UserList
        users={users.map(({ joinedAt, role, ...user }) => ({
          ...user,
          joinedOn: shortDate(joinedAt),
          admin: role === "admin",
          you: user.id === me?.id,
        }))}
      />
    </main>
  );
}
