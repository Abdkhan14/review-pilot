import { cn } from "@/lib/utils";

type Props = {
  title: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export function AdminPanel({ title, aside, className, children }: Props) {
  return (
    <section className={cn("flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-4", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
