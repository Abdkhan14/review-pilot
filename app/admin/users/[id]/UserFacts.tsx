import { deviceName } from "@/lib/user-agent";

type Props = {
  role: string | null;
  trialUsedOn: string | null;
  stripeCustomer: { id: string; url: string } | null;
  sessionUserAgents: (string | null)[];
};

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-zinc-600">{label}</dt>
      <dd className="text-right text-zinc-900">{children}</dd>
    </div>
  );
}

function sessionsText(userAgents: (string | null)[]): string {
  if (userAgents.length === 0) return "none";
  const devices = [...new Set(userAgents.map(deviceName))];
  return `${userAgents.length} (${devices.join(", ")})`;
}

export function UserFacts({ role, trialUsedOn, stripeCustomer, sessionUserAgents }: Props) {
  return (
    <dl className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5">
      <Fact label="Role">{role ?? "user"}</Fact>
      <Fact label="Trial used">{trialUsedOn ?? "never"}</Fact>
      <Fact label="Stripe customer">
        {stripeCustomer ? (
          <a href={stripeCustomer.url} target="_blank" rel="noreferrer" className="font-mono hover:underline">
            {stripeCustomer.id} ↗
          </a>
        ) : (
          "none"
        )}
      </Fact>
      <Fact label="Sessions">{sessionsText(sessionUserAgents)}</Fact>
    </dl>
  );
}
