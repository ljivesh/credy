import type { TraceStatus } from '@credy/schemas';
import { cn } from '@/lib/utils';

/**
 * Says so when a reply failed or was stopped. A reply that went fine
 * shows nothing: the exceptions are what an admin is looking for.
 */
export function StatusText({
  status,
  className,
}: {
  status: TraceStatus;
  className?: string;
}) {
  if (status === 'ok') return null;
  return (
    <span
      className={cn(
        'font-medium',
        status === 'error'
          ? 'text-red-600 dark:text-red-400'
          : 'text-amber-700 dark:text-amber-400',
        className
      )}
    >
      {status === 'error' ? 'Failed' : 'Stopped'}
    </span>
  );
}
