'use client';

import { Badge } from '@/app/_components/ui/badge';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { useLenders } from '@/hooks/use-lenders';

/** One line under the page title: which lenders will be compared. */
export function LenderList() {
  const { data: lenders, isPending, isError, refetch } = useLenders();

  if (isPending) return <Skeleton className="h-6 w-64" />;

  if (isError) {
    return (
      <p className="text-destructive text-sm" role="alert">
        Could not load the lenders.{' '}
        <button type="button" className="underline" onClick={() => refetch()}>
          Try again
        </button>
      </p>
    );
  }

  if (lenders.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No lenders are set up yet.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
      <span>Comparing</span>
      {lenders.map((lender) => (
        <Badge key={lender.id} variant="secondary">
          {lender.name}
        </Badge>
      ))}
    </div>
  );
}
