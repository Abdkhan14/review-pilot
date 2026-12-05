type Props = {
  reason: string | null;
  /** Formatted end date, or null for a ban with no end. */
  until: string | null;
};

export function BanNotice({ reason, until }: Props) {
  return (
    <section className="rounded-lg border border-red-200 bg-red-50 px-4 py-3.5 text-red-700">
      <p className="font-semibold">Banned · {until ? `until ${until}` : "forever"}</p>
      <p className="mt-1 text-sm">
        {reason ? `Reason: ${reason}. ` : ""}Sessions signed out. Their QRs still scan unless you delete them.
      </p>
    </section>
  );
}
