import Link from "next/link";
import { ChevronLeft } from "lucide-react";

type Props = { href?: string; label?: string };

export function BackLink({ href = "/app", label = "Your QR codes" }: Props) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900">
      <ChevronLeft className="size-3.5" aria-hidden />
      {label}
    </Link>
  );
}
