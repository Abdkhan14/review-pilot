import { Badge } from "@/components/ui/badge";
import type { Plan } from "@/lib/plan";

const BADGES: Record<Plan, { label: string; variant: "success" | "default" | "outline" | "danger" }> = {
  assisted: { label: "Assisted", variant: "success" },
  basic: { label: "Basic", variant: "default" },
  trial: { label: "Trial", variant: "outline" },
  inactive: { label: "Inactive", variant: "danger" },
};

/** `count` above one shows how many QRs are on this plan, e.g. "Assisted ×2". */
export function PlanBadge({ plan, count = 1 }: { plan: Plan; count?: number }) {
  const { label, variant } = BADGES[plan];
  return (
    <Badge variant={variant} className="rounded-full">
      {count > 1 ? `${label} ×${count}` : label}
    </Badge>
  );
}
