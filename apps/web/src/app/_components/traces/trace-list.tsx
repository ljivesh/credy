'use client';

import type { TraceStatus, TraceSummary } from '@credy/schemas';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronRight, Loader2, Sparkles, Wrench, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/app/_components/ui/button';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { fetchTraceStats, fetchTraces } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  formatAgo,
  formatCompact,
  formatCount,
  formatDuration,
  formatTime,
  promptLabel,
} from './format';
import { StatusBadge, statusDot } from './status-badge';

const FILTERS: { label: string; status: TraceStatus | undefined }[] = [
  { label: 'All', status: undefined },
  { label: 'OK', status: 'ok' },
  { label: 'Failed', status: 'error' },
  { label: 'Stopped', status: 'stopped' },
];

function StatCard({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone?: 'bad';
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p
        className={cn(
          'mt-1 font-semibold text-2xl tabular-nums tracking-tight',
          tone === 'bad' && 'text-red-600 dark:text-red-400'
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-muted-foreground text-xs">{detail}</p>
    </div>
  );
}

/** The totals above the list. Leaves no gap if they cannot be loaded. */
function Stats() {
  const stats = useQuery({
    queryKey: ['trace-stats'],
    queryFn: fetchTraceStats,
  });
  if (stats.isError) return null;
  if (!stats.data) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((card) => (
          <Skeleton key={card} className="h-[5.5rem] rounded-xl" />
        ))}
      </div>
    );
  }
  const { total, failed, stopped, averageDurationMs } = stats.data;
  const failedShare = total === 0 ? 0 : Math.round((failed / total) * 100);
  const period = `last ${stats.data.days} days`;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard label="Replies" value={formatCount(total)} detail={period} />
      <StatCard
        label="Failed"
        value={formatCount(failed)}
        detail={`${failedShare}% of replies · ${formatCount(stopped)} stopped`}
        tone={failed > 0 ? 'bad' : undefined}
      />
      <StatCard
        label="Average time"
        value={
          averageDurationMs === null ? '—' : formatDuration(averageDurationMs)
        }
        detail="question to finished answer"
      />
      <StatCard
        label="Tokens"
        value={formatCompact(stats.data.inputTokens + stats.data.outputTokens)}
        detail={`${formatCompact(stats.data.inputTokens)} in · ${formatCompact(stats.data.outputTokens)} out`}
      />
    </div>
  );
}

// The same columns for the heading and every row.
const COLUMNS =
  'grid items-center gap-4 px-4 grid-cols-[1fr_auto] md:grid-cols-[minmax(0,1fr)_5.5rem_7rem_8rem_1rem] lg:grid-cols-[minmax(0,1fr)_6rem_5.5rem_7rem_8rem_1rem]';

function Row({ trace, slowest }: { trace: TraceSummary; slowest: number }) {
  const tokens =
    trace.inputTokens === null && trace.outputTokens === null
      ? null
      : (trace.inputTokens ?? 0) + (trace.outputTokens ?? 0);
  return (
    <li>
      <Link
        href={`/admin/traces/${trace.id}`}
        className={cn(
          COLUMNS,
          'group py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none'
        )}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className={cn(
              'mt-1.5 size-2 shrink-0 rounded-full',
              statusDot[trace.status]
            )}
          />
          <div className="min-w-0">
            <p className="truncate font-medium text-sm">{trace.input}</p>
            <p className="mt-0.5 truncate text-muted-foreground text-xs">
              {trace.userName}
              <span aria-hidden> · </span>
              <span title={formatTime(trace.startedAt)}>
                {formatAgo(trace.startedAt)}
              </span>
              <span aria-hidden> · </span>
              prompt {promptLabel(trace.promptVersion)}
            </p>
          </div>
        </div>

        <div className="hidden lg:block">
          <StatusBadge status={trace.status} />
        </div>

        <div className="hidden items-center gap-2.5 text-muted-foreground text-xs tabular-nums md:flex">
          <span
            className="inline-flex items-center gap-1"
            title={`${trace.generations} model calls`}
          >
            <Sparkles aria-hidden className="size-3.5 text-primary" />
            {trace.generations}
          </span>
          <span
            className="inline-flex items-center gap-1"
            title={`${trace.toolCalls} tool runs`}
          >
            <Wrench aria-hidden className="size-3.5 text-amber-500" />
            {trace.toolCalls}
          </span>
        </div>

        <div className="hidden text-right text-xs tabular-nums md:block">
          {tokens === null ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <>
              <p className="font-medium">{formatCount(tokens)}</p>
              <p className="text-muted-foreground">tokens</p>
            </>
          )}
        </div>

        <div className="w-16 text-right md:w-auto">
          <p className="font-medium text-xs tabular-nums">
            {formatDuration(trace.durationMs)}
          </p>
          {/* How long this reply took next to the slowest one listed. */}
          <div className="mt-1.5 hidden h-1 rounded-full bg-muted md:block">
            <div
              className={cn('h-full rounded-full', statusDot[trace.status])}
              style={{
                width: `${Math.max((trace.durationMs / slowest) * 100, 3)}%`,
              }}
            />
          </div>
        </div>

        <ChevronRight
          aria-hidden
          className="hidden size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground md:block"
        />
      </Link>
    </li>
  );
}

/**
 * The Traces page: totals for the week, then every assistant reply, newest
 * first. `promptVersion` narrows the list to the replies one prompt
 * version answered (the Prompt page links here with it).
 */
export function TraceList({ promptVersion }: { promptVersion?: number }) {
  const [status, setStatus] = useState<TraceStatus | undefined>(undefined);

  const traces = useInfiniteQuery({
    queryKey: ['traces', status ?? 'all', promptVersion ?? 'any'],
    queryFn: ({ pageParam }) => fetchTraces(pageParam, status, promptVersion),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = traces.data?.pages.flatMap((page) => page.traces) ?? [];
  const slowest = Math.max(...rows.map((trace) => trace.durationMs), 1);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-semibold text-2xl tracking-tight">Traces</h1>
        <p className="text-muted-foreground text-sm">
          Every assistant reply, with the model calls and tool runs behind it.
        </p>
      </div>

      <Stats />

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {FILTERS.map((filter) => (
            <button
              key={filter.label}
              type="button"
              aria-pressed={status === filter.status}
              onClick={() => setStatus(filter.status)}
              className={cn(
                'rounded-md px-3 py-1 text-sm transition-colors',
                status === filter.status
                  ? 'bg-background font-medium shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
        {promptVersion !== undefined && (
          <Link
            href="/admin/traces"
            className="inline-flex items-center gap-1.5 rounded-full border bg-background py-1 pr-2 pl-3 text-sm hover:bg-muted/50"
          >
            Prompt {promptLabel(promptVersion)}
            <X aria-hidden className="size-3.5 text-muted-foreground" />
            <span className="sr-only">Show every prompt version</span>
          </Link>
        )}
      </div>

      {traces.isPending && (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      )}

      {traces.isError && (
        <div className="rounded-xl border border-red-400/60 p-4 text-sm">
          <p className="text-red-600 dark:text-red-400">
            Could not load the traces.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => traces.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {traces.isSuccess && rows.length === 0 && (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <p className="font-medium">
            {status || promptVersion !== undefined
              ? 'No replies match'
              : 'No traces yet'}
          </p>
          <p className="mt-1 text-muted-foreground text-sm">
            {status || promptVersion !== undefined
              ? 'Try another filter.'
              : 'Ask the assistant something and the reply shows up here.'}
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div
            className={cn(
              COLUMNS,
              'hidden border-b bg-muted/40 py-2 font-medium text-muted-foreground text-xs md:grid'
            )}
          >
            <span className="pl-5">Question</span>
            <span className="hidden lg:block">Status</span>
            <span>Steps</span>
            <span className="text-right">Tokens</span>
            <span className="text-right">Took</span>
            <span />
          </div>
          <ul className="divide-y">
            {rows.map((trace) => (
              <Row key={trace.id} trace={trace} slowest={slowest} />
            ))}
          </ul>
        </div>
      )}

      {traces.hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => traces.fetchNextPage()}
            disabled={traces.isFetchingNextPage}
          >
            {traces.isFetchingNextPage && (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            )}
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
