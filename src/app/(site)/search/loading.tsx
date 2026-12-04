import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="container-page pt-16" aria-busy="true" aria-label="Loading search results">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-4 h-12 w-2/3" />
      <Skeleton className="mt-6 h-12 w-full max-w-2xl rounded-full" />
      <div className="mt-12 space-y-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="grid grid-cols-[112px_1fr] gap-4 sm:grid-cols-[200px_1fr]">
            <Skeleton className="aspect-[4/3] rounded-xl" />
            <div className="space-y-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-6 w-4/5" /><Skeleton className="h-4 w-1/2" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
