'use client';

import type { TraceStatus } from '@credy/schemas';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/app/_components/ui/button';
import { Skeleton } from '@/app/_components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/app/_components/ui/table';
import { TextTabs } from '@/app/_components/ui/text-tabs';
import { fetchTraceStats, fetchTraces } from '@/lib/api';
import { formatCount, formatDuration, formatTime, promptLabel } from './format';
import { StatusText } from './status-badge';

type Filter = 'all' | TraceStatus;

const FILTERS: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' },
  { label: 'OK', value: 'ok' },
  { label: 'Failed', value: 'error' },
  { label: 'Stopped', value: 'stopped' },
];

/** The week in one sentence. Says nothing if it cannot be loaded. */
function Summary() {
  const stats = useQuery({
    queryKey: ['trace-stats'],
    queryFn: fetchTraceStats,
  });
  if (!stats.data) return null;
  const { days, total, failed, stopped, averageDurationMs } = stats.data;
  const tokens = stats.data.inputTokens + stats.data.outputTokens;
  if (total === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No replies in the last {days} days.
      </p>
    );
  }
  return (
    <p className="text-muted-foreground text-sm">
      <span className="text-foreground">
        {formatCount(total)} {total === 1 ? 'reply' : 'replies'}
      </span>{' '}
      in the last {days} days.{' '}
      <span
        className={
          failed > 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground'
        }
      >
        {formatCount(failed)} failed
      </span>
      {stopped > 0 && `, ${formatCount(stopped)} stopped`}.{' '}
      {averageDurationMs !== null && (
        <>
          <span className="text-foreground">
            {formatDuration(averageDurationMs)}
          </span>{' '}
          on average,{' '}
        </>
      )}
      <span className="text-foreground">{formatCount(tokens)}</span> tokens
      used.
    </p>
  );
}

/**
 * The Traces page: every assistant reply, newest first. `promptVersion`
 * narrows the list to the replies one prompt version answered (the Prompt
 * page links here with it).
 */
export function TraceList({ promptVersion }: { promptVersion?: number }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const status = filter === 'all' ? undefined : filter;

  const traces = useInfiniteQuery({
    queryKey: ['traces', filter, promptVersion ?? 'any'],
    queryFn: ({ pageParam }) => fetchTraces(pageParam, status, promptVersion),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = traces.data?.pages.flatMap((page) => page.traces) ?? [];
  const narrowed = status !== undefined || promptVersion !== undefined;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-semibold text-2xl">Traces</h1>
        <p className="text-muted-foreground text-sm">
          Every assistant reply, with the model calls and tool runs behind it.
        </p>
      </div>

      <Summary />

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b">
        <TextTabs
          tabs={FILTERS}
          value={filter}
          onChange={setFilter}
          className="border-b-0"
        />
        {promptVersion !== undefined && (
          <p className="pb-2 text-muted-foreground text-sm">
            Only replies answered with prompt {promptLabel(promptVersion)}.{' '}
            <Link
              href="/admin/traces"
              className="text-foreground underline underline-offset-2"
            >
              Show all
            </Link>
          </p>
        )}
      </div>

      {traces.isPending && (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-10 w-full" />
          ))}
        </div>
      )}

      {traces.isError && (
        <div className="text-sm">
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
        <p className="py-10 text-center text-muted-foreground text-sm">
          {narrowed
            ? 'No replies match.'
            : 'No traces yet. Ask the assistant something and the reply shows up here.'}
        </p>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Question</TableHead>
                <TableHead className="hidden md:table-cell">User</TableHead>
                <TableHead className="hidden text-right lg:table-cell">
                  Model calls
                </TableHead>
                <TableHead className="hidden text-right lg:table-cell">
                  Tool runs
                </TableHead>
                <TableHead className="hidden text-right md:table-cell">
                  Tokens
                </TableHead>
                <TableHead className="text-right">Took</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((trace) => {
                const href = `/admin/traces/${trace.id}`;
                const tokens =
                  trace.inputTokens === null && trace.outputTokens === null
                    ? null
                    : (trace.inputTokens ?? 0) + (trace.outputTokens ?? 0);
                return (
                  <TableRow
                    key={trace.id}
                    className="cursor-pointer"
                    onClick={() => router.push(href)}
                  >
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatTime(trace.startedAt)}
                    </TableCell>
                    <TableCell className="max-w-0 sm:w-1/2">
                      <span className="flex items-baseline gap-2">
                        {/* The link is what the keyboard reaches. */}
                        <Link
                          href={href}
                          onClick={(event) => event.stopPropagation()}
                          className="truncate font-medium hover:underline"
                        >
                          {trace.input}
                        </Link>
                        <StatusText
                          status={trace.status}
                          className="shrink-0 text-xs"
                        />
                      </span>
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap md:table-cell">
                      {trace.userName}
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">
                      {trace.generations}
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">
                      {trace.toolCalls}
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums md:table-cell">
                      {tokens === null ? '—' : formatCount(tokens)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {formatDuration(trace.durationMs)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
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
