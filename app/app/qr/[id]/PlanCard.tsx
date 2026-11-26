import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PlanBadge } from "@/components/app/PlanBadge";
import { PLAN_PRICES, type PlanCardState } from "@/lib/plan";
import { cn } from "@/lib/utils";
import { CancelAssistedDialog } from "./CancelAssistedDialog";
import { CheckoutButton } from "./CheckoutButton";
import { CheckoutButtons } from "./CheckoutButtons";
import { Panel } from "./Panel";
import { PortalButton } from "./PortalButton";
import { ResumeButton } from "./ResumeButton";

type Trial = {
  started: boolean;
  generationsUsed: number;
  generationLimit: number;
  handoffsUsed: number;
  handoffLimit: number;
};

/** Dates already formatted for display, e.g. "Nov 5". */
type Billing = {
  basicPaidOn: string | null;
  periodEndsOn: string | null;
  sponsoredPlan: "Basic" | "Assisted" | null;
};

type Props = {
  qr: { id: string; name: string };
  state: PlanCardState;
  trial: Trial;
  billing: Billing;
};

const ASSISTED_PRICE = `${PLAN_PRICES.assisted.price} ${PLAN_PRICES.assisted.period}`;
const ADD_ASSISTED = `Add Assisted · ${PLAN_PRICES.assisted.short}`;
const RESTART_ASSISTED = `Restart Assisted · ${PLAN_PRICES.assisted.short}`;

function StatusText({ tone, children }: { tone: "green" | "amber" | "red"; children: string }) {
  const color = { green: "text-green-700", amber: "text-amber-700", red: "text-red-600" }[tone];
  return <span className={cn("text-sm font-medium", color)}>{children}</span>;
}

const ASIDES: Record<PlanCardState, React.ReactNode> = {
  trial: <PlanBadge plan="trial" />,
  basic: <PlanBadge plan="basic" />,
  fell_back: <PlanBadge plan="basic" />,
  assisted: <StatusText tone="green">Active</StatusText>,
  ending: <StatusText tone="amber">Ending</StatusText>,
  past_due: <StatusText tone="amber">Payment failed</StatusText>,
  sponsored: (
    <Badge variant="info" className="rounded-full">
      Sponsored
    </Badge>
  ),
  inactive: <StatusText tone="red">No plan</StatusText>,
};

const BORDERS: Partial<Record<PlanCardState, string>> = {
  ending: "border-amber-200",
  past_due: "border-amber-200",
  inactive: "border-red-200",
};

function PlanTitle({ name, detail }: { name: string; detail?: string }) {
  return (
    <p className="text-2xl font-bold tracking-tight text-zinc-900">
      {name} {detail && <span className="text-base font-normal text-zinc-500">{detail}</span>}
    </p>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-zinc-100 px-4 py-3 text-sm leading-relaxed text-zinc-700">{children}</p>;
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-sm text-zinc-600">
        <span>{label}</span>
        <span className="font-mono text-zinc-900">
          {used} / {limit}
        </span>
      </div>
      <Progress value={used} max={limit} label={label} />
    </div>
  );
}

function TrialMeters({ trial }: { trial: Trial }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Meter label="Generations" used={trial.generationsUsed} limit={trial.generationLimit} />
      <Meter label="Handoffs" used={trial.handoffsUsed} limit={trial.handoffLimit} />
    </div>
  );
}

function endsOn(billing: Billing): string {
  return billing.periodEndsOn ?? "the end of the period";
}

function qrReturnPath(qr: Props["qr"]): string {
  return `/app/qr/${qr.id}`;
}

function TrialPlan({ qr, trial }: Props) {
  return (
    <>
      <PlanTitle name="Free trial" />
      <TrialMeters trial={trial} />
      <p className="text-sm text-zinc-500">Ends at whichever comes first. Pick a plan now so there&apos;s no gap.</p>
      <CheckoutButtons qrId={qr.id} />
    </>
  );
}

function InactivePlan({ trial }: Props) {
  return (
    <>
      <p className="text-lg text-zinc-900">{trial.started ? "Free trial ended" : "No plan yet"}</p>
      {trial.started && (
        <>
          <TrialMeters trial={trial} />
          <p className="text-sm text-zinc-500">The trial ends at whichever limit comes first.</p>
        </>
      )}
    </>
  );
}

function BasicPlan({ qr, billing }: Props) {
  return (
    <>
      <PlanTitle name="Basic" detail="lifetime" />
      <p className="text-zinc-700">
        {billing.basicPaidOn ? `Paid ${billing.basicPaidOn}. ` : ""}Scans go straight to your Google review page.
        Nothing is counted.
      </p>
      <Note>Want customers to get drafts again? Add Assisted. Basic stays as the backup.</Note>
      <CheckoutButton qrId={qr.id} plan="assisted" label={ADD_ASSISTED} className="w-full" />
    </>
  );
}

function AssistedPlan({ qr, billing }: Props) {
  return (
    <>
      <PlanTitle name="Assisted" detail={ASSISTED_PRICE} />
      <p className="text-zinc-700">Renews {endsOn(billing)}</p>
      {billing.basicPaidOn && (
        <Note>
          Basic backup paid {billing.basicPaidOn}. If Assisted ends, scans go straight to your Google review page
          instead of stopping.
        </Note>
      )}
      <div className="flex flex-wrap gap-3">
        <CancelAssistedDialog
          qrId={qr.id}
          qrName={qr.name}
          endsOn={endsOn(billing)}
          fallsBackToBasic={billing.basicPaidOn !== null}
        />
        <PortalButton label="Change card" returnPath={qrReturnPath(qr)} variant="ghost" />
      </div>
    </>
  );
}

function EndingPlan({ qr, billing }: Props) {
  const until = endsOn(billing);
  return (
    <>
      <PlanTitle name="Assisted" detail={ASSISTED_PRICE} />
      <p className="text-amber-700">Ends {until}. No more charges.</p>
      <Note>
        {billing.basicPaidOn
          ? `After ${until}: falls back to Basic, so scans go straight to Google.`
          : `After ${until} this QR goes inactive.`}
      </Note>
      <ResumeButton qrId={qr.id} />
    </>
  );
}

function PastDuePlan({ qr }: Props) {
  return (
    <>
      <PlanTitle name="Assisted" detail={ASSISTED_PRICE} />
      <Alert variant="warning">
        Your card was declined. Stripe will try again over the next few days. The QR keeps working meanwhile.
      </Alert>
      <PortalButton label="Update card" returnPath={qrReturnPath(qr)} className="w-full" />
    </>
  );
}

function FellBackPlan({ qr }: Props) {
  return (
    <>
      <PlanTitle name="Basic" detail="lifetime" />
      <p className="text-zinc-700">Assisted ended. Scans now go straight to your Google review page.</p>
      <p className="text-xs text-zinc-500">New checkout, same QR link.</p>
      <CheckoutButton qrId={qr.id} plan="assisted" label={RESTART_ASSISTED} className="w-full" />
    </>
  );
}

function SponsoredPlan({ billing }: Props) {
  return (
    <>
      <PlanTitle name={billing.sponsoredPlan ?? "Sponsored"} detail="free" />
      <p className="text-zinc-700">
        Review Pilot is covering this plan for you. Daily limits still apply. Nothing to manage here.
      </p>
    </>
  );
}

const BODIES: Record<PlanCardState, React.ComponentType<Props>> = {
  trial: TrialPlan,
  inactive: InactivePlan,
  basic: BasicPlan,
  assisted: AssistedPlan,
  ending: EndingPlan,
  past_due: PastDuePlan,
  fell_back: FellBackPlan,
  sponsored: SponsoredPlan,
};

export function PlanCard(props: Props) {
  const Body = BODIES[props.state];
  return (
    <Panel title="Plan" aside={ASIDES[props.state]} className={BORDERS[props.state]}>
      <Body {...props} />
    </Panel>
  );
}
