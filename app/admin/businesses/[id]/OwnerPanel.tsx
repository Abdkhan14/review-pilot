import Link from "next/link";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { Fact } from "@/components/admin/Fact";
import { LogInAsButton } from "@/components/admin/LogInAsButton";
import { countOf } from "@/lib/format";

type Props = {
  owner: { id: string; name: string; email: string; qrCount: number };
  canLogInAs: boolean;
};

export function OwnerPanel({ owner, canLogInAs }: Props) {
  return (
    <AdminPanel title="Owner">
      <dl>
        <Fact label="Email">{owner.email}</Fact>
        <Fact label="Name">
          <Link href={`/admin/users/${owner.id}`} className="hover:underline">
            {owner.name} · {countOf(owner.qrCount, "QR")}
          </Link>
        </Fact>
      </dl>
      {canLogInAs && <LogInAsButton userId={owner.id} label="Log in as owner" className="w-full" />}
    </AdminPanel>
  );
}
