import { formatMoney, longDate } from "@/lib/format";
import type { PaidPlan } from "@/lib/plan";
import type { QrInvoice } from "@/lib/stripe";

const ITEM_NAMES: Record<PaidPlan, string> = { basic: "Basic (lifetime)", assisted: "Assisted" };

export function BillingList({ invoices }: { invoices: QrInvoice[] }) {
  if (invoices.length === 0) return <p className="text-sm text-zinc-600">No payments yet.</p>;

  return (
    <table className="w-full text-sm">
      <thead className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
        <tr>
          <th className="pb-2 font-medium">Date</th>
          <th className="pb-2 font-medium">Item</th>
          <th className="pb-2 text-right font-medium">Amount</th>
        </tr>
      </thead>
      <tbody>
        {invoices.map((invoice) => (
          <tr key={invoice.id} className="border-b border-zinc-100 text-zinc-900">
            <td className="py-3">{longDate(invoice.date)}</td>
            <td className="py-3">{invoice.plan ? ITEM_NAMES[invoice.plan] : "Payment"}</td>
            <td className="py-3 text-right">
              {formatMoney(invoice.amount, invoice.currency)}
              {invoice.receiptUrl && (
                <a href={invoice.receiptUrl} target="_blank" rel="noreferrer" className="ml-4 underline">
                  Receipt
                </a>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
