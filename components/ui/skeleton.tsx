export function Skeleton({ className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`animate-pulse bg-zinc-200 ${className}`}
      {...props}
    />
  );
}

/** Wraps a page's placeholder blocks and announces them to screen readers as loading. */
export function PageSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      {children}
    </div>
  );
}

/** A page-shaped placeholder: a heading bar over `rows` cards. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <PageSkeleton>
      <Skeleton className="h-9 w-56 rounded-md" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: rows }, (_, row) => (
          <Skeleton key={row} className="h-20 rounded-xl" />
        ))}
      </div>
    </PageSkeleton>
  );
}
