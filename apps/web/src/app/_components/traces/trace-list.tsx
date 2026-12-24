'use client';

import type { TraceStatus } from '@credy/schemas';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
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
import { fetchTraces } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatDuration, formatTime, formatTokens } from './format';
import { StatusBadge } from './status-badge';

const FILTERS: { label: string; status: TraceStatus | undefined }[] = [
  { label: 'All', status: undefined },
  { label: 'OK', status: 'ok' },
  { label: 'Failed', status: 'error' },
  { label: 'Stopped', status: 'stopped' },
];

/** The Traces page: every assistant reply, newest first. */
export function TraceList() {
  const router = useRouter();
  const [status, setStatus] = useState<TraceStatus | undefined>(undefined);

  const traces = useInfiniteQuery({
    queryKey: ['traces', status ?? 'all'],
    queryFn: ({ pageParam }) => fetchTraces(pageParam, status),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = traces.data?.pages.flatMap((page) => page.traces) ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-semibold text-2xl">Traces</h1>
          <p className="text-muted-foreground text-sm">
            Every assistant reply, with the model calls and tool runs behind it.
          </p>
        </div>
        <div className="flex gap-1 rounded-lg border p-1">
          {FILTERS.map((filter) => (
            <button
              key={filter.label}
              type="button"
              onClick={() => setStatus(filter.status)}
              className={cn(
                'rounded-md px-3 py-1 text-sm transition-colors',
                status === filter.status
                  ? 'bg-accent font-medium text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {traces.isPending && (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-12 w-full" />
          ))}
        </div>
      )}

      {traces.isError && (
        <div className="rounded-lg border border-red-400/60 p-4 text-sm">
          <p className="text-red-500 dark:text-red-400">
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
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No traces yet</p>
          <p className="text-muted-foreground text-sm">
            Ask the assistant something and the reply shows up here.
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Question</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Steps</TableHead>
                <TableHead className="text-right">Tokens</TableHead>
                <TableHead className="text-right">Took</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((trace) => (
                <TableRow
                  key={trace.id}
                  tabIndex={0}
                  className="cursor-pointer"
                  onClick={() => router.push(`/admin/traces/${trace.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      router.push(`/admin/traces/${trace.id}`);
                    }
                  }}
                >
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatTime(trace.startedAt)}
                  </TableCell>
                  <TableCell className="max-w-xs truncate font-medium">
                    {trace.input}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {trace.userName}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={trace.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {trace.generations} model · {trace.toolCalls} tool
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {formatTokens(trace.inputTokens, trace.outputTokens)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {formatDuration(trace.durationMs)}
                  </TableCell>
                </TableRow>
              ))}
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
