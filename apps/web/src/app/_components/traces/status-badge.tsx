import type { TraceStatus } from '@credy/schemas';
import { cn } from '@/lib/utils';

const styles: Record<TraceStatus, string> = {
  ok: 'bg-primary/10 text-primary',
  error: 'bg-red-500/10 text-red-600 dark:text-red-400',
  stopped: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
};

export const statusDot: Record<TraceStatus, string> = {
  ok: 'bg-primary',
  error: 'bg-red-500',
  stopped: 'bg-amber-500',
};

export const statusLabel: Record<TraceStatus, string> = {
  ok: 'OK',
  error: 'Failed',
  stopped: 'Stopped',
};

export function StatusBadge({ status }: { status: TraceStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium text-xs',
        styles[status]
      )}
    >
      <span
        aria-hidden
        className={cn('size-1.5 rounded-full', statusDot[status])}
      />
      {statusLabel[status]}
    </span>
  );
}
