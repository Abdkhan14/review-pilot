/** One label and value row; wrap several in a <dl>. */
export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-zinc-600">{label}</dt>
      <dd className="text-right text-zinc-900">{children}</dd>
    </div>
  );
}
