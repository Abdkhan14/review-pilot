import { PLAN_PRICES } from "@/lib/plan";
import { CheckoutButton } from "./CheckoutButton";

/** Basic and Assisted side by side, for a QR that has neither. */
export function CheckoutButtons({ qrId }: { qrId: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <CheckoutButton qrId={qrId} plan="basic" variant="outline" label={`Basic · ${PLAN_PRICES.basic.short}`} />
      <CheckoutButton qrId={qrId} plan="assisted" label={`Assisted · ${PLAN_PRICES.assisted.short}`} />
    </div>
  );
}
