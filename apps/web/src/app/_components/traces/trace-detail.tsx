'use client';

import type { Observation, Trace } from '@credy/schemas';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Sparkles, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/app/_components/ui/button';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { ApiError, fetchTrace } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatDuration, formatTime, formatTokens } from './format';
import { StatusBadge } from './status-badge';

/** JSON, or the text itself when the value is already text. */
function pretty(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

function Block({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <p className="mb-1 font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {label}
      </p>
      <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted/40 p-3 text-xs">
        {pretty(value)}
      </pre>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="font-medium text-sm">{value}</p>
    </div>
  );
}

/**
 * One step, as a row that opens. The bar shows when the step ran within
 * the whole reply and how long it took.
 */
function Step({ step, trace }: { step: Observation; trace: Trace }) {
  const [open, setOpen] = useState(false);
  const isModel = step.type === 'generation';
  const total = Math.max(trace.durationMs, 1);
  const offset = Date.parse(step.startedAt) - Date.parse(trace.startedAt);
  const left = Math.min(Math.max((offset / total) * 100, 0), 99);
  const width = Math.min(
    Math.max((step.durationMs / total) * 100, 1),
    100 - left
  );

  return (
    <li className="rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-3 text-left"
      >
        <ChevronRight
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-90'
          )}
        />
        {isModel ? (
          <Sparkles aria-hidden className="size-4 shrink-0 text-primary" />
        ) : (
          <Wrench aria-hidden className="size-4 shrink-0 text-amber-500" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-sm">
            {isModel ? 'Model call' : 'Tool'}{' '}
            <span className="font-normal text-muted-foreground">
              {step.name}
            </span>
            {step.status === 'error' && (
              <span className="ml-2 text-red-500 text-xs dark:text-red-400">
                failed
              </span>
            )}
          </p>
          <div className="mt-1.5 h-1.5 rounded-full bg-muted">
            <div
              className={cn(
                'h-full rounded-full',
                step.status === 'error'
                  ? 'bg-red-400'
                  : isModel
                    ? 'bg-primary'
                    : 'bg-amber-500'
              )}
              style={{ marginLeft: `${left}%`, width: `${width}%` }}
            />
          </div>
        </div>
        <div className="shrink-0 text-right text-xs tabular-nums">
          <p className="font-medium">{formatDuration(step.durationMs)}</p>
          {isModel && (
            <p className="text-muted-foreground">
              {formatTokens(step.inputTokens, step.outputTokens)}
            </p>
          )}
        </div>
      </button>

      {open && (
        <div className="space-y-3 border-t p-3">
          {step.error && <Block label="Error" value={step.error} />}
          {isModel && step.firstTokenMs !== null && (
            <p className="text-muted-foreground text-xs">
              First text after {formatDuration(step.firstTokenMs)}
            </p>
          )}
          <Block
            label={isModel ? 'Messages sent' : 'Arguments'}
            value={step.input}
          />
          <Block
            label={isModel ? 'Model output' : 'Result'}
            value={step.output}
          />
        </div>
      )}
    </li>
  );
}

/** The page for one trace: summary, question and answer, then each step. */
export function TraceDetail({ id }: { id: string }) {
  const [showSystem, setShowSystem] = useState(false);
  const query = useQuery({
    queryKey: ['trace', id],
    queryFn: () => fetchTrace(id),
    retry: false,
  });
  const trace = query.data;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/admin/traces">
          <ArrowLeft aria-hidden className="size-4" />
          All traces
        </Link>
      </Button>

      {query.isPending && <Skeleton className="h-64 w-full" />}

      {query.isError && (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">
            {query.error instanceof ApiError && query.error.status === 404
              ? 'This trace does not exist'
              : 'Could not load the trace'}
          </p>
        </div>
      )}

      {trace && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-semibold text-2xl">Trace</h1>
            <StatusBadge status={trace.status} />
            <span className="text-muted-foreground text-sm">
              {formatTime(trace.startedAt)} · {trace.userName} (
              {trace.userEmail})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Took" value={formatDuration(trace.durationMs)} />
            <Stat
              label="Tokens"
              value={formatTokens(trace.inputTokens, trace.outputTokens)}
            />
            <Stat
              label="Steps"
              value={`${trace.generations} model · ${trace.toolCalls} tool`}
            />
            <Stat
              label="Model · prompt"
              value={`${trace.model ?? '—'} · ${
                trace.promptVersion === 0
                  ? 'built-in'
                  : `v${trace.promptVersion}`
              }`}
            />
          </div>

          {trace.error && <Block label="Error" value={trace.error} />}
          <Block label="Question" value={trace.input} />
          <Block
            label="Answer shown"
            value={trace.output || '(nothing was shown)'}
          />

          <div>
            <h2 className="mb-2 font-semibold">Steps</h2>
            <ol className="space-y-2">
              {trace.observations.map((step) => (
                <Step key={step.id} step={step} trace={trace} />
              ))}
            </ol>
          </div>

          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSystem(!showSystem)}
            >
              {showSystem ? 'Hide' : 'Show'} the instructions the model was
              given
            </Button>
            {showSystem && (
              <div className="mt-3">
                <Block label="System prompt" value={trace.system} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
