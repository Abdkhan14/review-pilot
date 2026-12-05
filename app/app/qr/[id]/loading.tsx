import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";

/** Mirrors the QR page: a heading, the QR on the left and its panels on the right. */
export default function Loading() {
  return (
    <PageSkeleton>
      <Skeleton className="h-4 w-28 rounded-md" />
      <Skeleton className="h-9 w-64 rounded-md" />
      <div className="grid items-start gap-6 md:grid-cols-[20rem_1fr]">
        <Skeleton className="aspect-square rounded-xl" />
        <div className="flex flex-col gap-6">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    </PageSkeleton>
  );
}
