import { Skeleton } from '@/components/ui/skeleton';

export default function SupportLoading() {
  return (
    <div className="min-h-screen bg-background p-8">
      <Skeleton className="mb-6 h-8 w-32" />
      <div className="max-w-2xl space-y-6">
        <div className="rounded-xl border border-border bg-card p-6">
          <Skeleton className="mb-4 h-6 w-40" />
          <Skeleton className="mb-2 h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <div className="rounded-xl border border-border bg-card p-6">
          <Skeleton className="mb-4 h-6 w-36" />
          <Skeleton className="mb-3 h-10 w-full" />
          <Skeleton className="mb-3 h-24 w-full" />
          <Skeleton className="h-10 w-32" />
        </div>
      </div>
    </div>
  );
}
