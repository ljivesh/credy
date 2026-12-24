import type { TraceStatus } from '@credy/schemas';
import { cn } from '@/lib/utils';

const styles: Record<TraceStatus, string> = {
  ok: 'border-primary/40 text-primary',
  error: 'border-red-400/60 text-red-500 dark:text-red-400',
  stopped: 'border-amber-500/50 text-amber-600 dark:text-amber-500',
};

const labels: Record<TraceStatus, string> = {
  ok: 'OK',
  error: 'Failed',
  stopped: 'Stopped',
};

export function StatusBadge({ status }: { status: TraceStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 font-medium text-xs',
        styles[status]
      )}
    >
      {labels[status]}
    </span>
  );
}
