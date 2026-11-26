import { listQrInvoices, type QrInvoice } from "@/lib/stripe";
import { BillingList } from "./BillingList";
import { Panel } from "./Panel";

type Props = {
  /** Null when the owner has never paid, so there's nothing to ask Stripe for. */
  customerId: string | null;
  businessId: string;
};

export async function BillingHistory({ customerId, businessId }: Props) {
  let invoices: QrInvoice[] | null = [];
  if (customerId) {
    invoices = await listQrInvoices(customerId, businessId).catch((err) => {
      console.error("[stripe] billing history failed", err);
      return null;
    });
  }

  return (
    <Panel title="Billing history">
      {invoices ? (
        <BillingList invoices={invoices} />
      ) : (
        <p className="text-sm text-zinc-600">Couldn&apos;t load billing history right now.</p>
      )}
    </Panel>
  );
}

export function BillingHistoryLoading() {
  return (
    <Panel title="Billing history">
      <p className="text-sm text-zinc-500">Loading payments…</p>
    </Panel>
  );
}
