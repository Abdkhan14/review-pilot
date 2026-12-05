"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { PlanBadge } from "@/components/app/PlanBadge";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { PlanCount } from "@/lib/admin-users";
import { countOf } from "@/lib/format";

export type UserRow = {
  id: string;
  email: string;
  name: string;
  joinedOn: string;
  qrCount: number;
  plans: PlanCount[];
  sponsored: boolean;
  banned: boolean;
  admin: boolean;
  tester: boolean;
  you: boolean;
};

function matches(user: UserRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return user.email.toLowerCase().includes(needle) || user.name.toLowerCase().includes(needle);
}

function UserBadges({ user }: { user: UserRow }) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {user.plans.map(({ plan, count }) => (
        <PlanBadge key={plan} plan={plan} count={count} />
      ))}
      {user.sponsored && <Badge variant="info">Sponsored</Badge>}
      {user.banned && <Badge variant="danger">Banned</Badge>}
      {user.admin && <Badge variant="default">Admin</Badge>}
      {user.tester && <Badge>Tester</Badge>}
    </div>
  );
}

function UserCard({ user }: { user: UserRow }) {
  return (
    <Link
      href={`/admin/users/${user.id}`}
      className="block rounded-lg border border-zinc-200 bg-white p-4 transition-colors hover:bg-zinc-50"
    >
      <div className="flex items-baseline justify-between gap-4">
        <span className="truncate font-semibold text-zinc-900">{user.email}</span>
        <span className="shrink-0 text-sm text-zinc-600">{countOf(user.qrCount, "QR")}</span>
      </div>
      <p className="mt-1 text-sm text-zinc-600">{user.you ? "You" : `${user.name} · joined ${user.joinedOn}`}</p>
      <UserBadges user={user} />
    </Link>
  );
}

export function UserList({ users }: { users: UserRow[] }) {
  const [query, setQuery] = useState("");
  const shown = users.filter((user) => matches(user, query));

  return (
    <div className="flex flex-col gap-4">
      <label className="relative block">
        <span className="sr-only">Search users</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or email"
          className="pl-9"
        />
      </label>
      {shown.length === 0 ? (
        <p className="text-sm text-zinc-500">No users match.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((user) => (
            <li key={user.id}>
              <UserCard user={user} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
