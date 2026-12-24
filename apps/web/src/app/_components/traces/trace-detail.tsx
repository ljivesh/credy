'use client';

import type { Observation, Trace } from '@credy/schemas';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ChevronDown,
  MessageSquareText,
  Sparkles,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Markdown } from '@/app/_components/prompt-kit/markdown';
import { Button } from '@/app/_components/ui/button';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { ApiError, fetchTrace } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatCount, formatDuration, formatTime, promptLabel } from './format';
import { JsonView } from './json-view';
import { StatusBadge } from './status-badge';

/** What is open on the right: the whole reply, or one step by position. */
type Selected = 'reply' | number;

// --- What a model call was sent and wrote back, read defensively: the
// --- columns are JSON, and older traces may not have today's shape.

interface ToolRequest {
  id: string;
  name: string;
  arguments: unknown;
}

interface SentMessage {
  role: string;
  content: unknown;
  toolCalls: ToolRequest[];
  toolCallId: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toolRequests(value: unknown): ToolRequest[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((call) => ({
    id: String(call.id ?? ''),
    name: String(call.name ?? 'tool'),
    arguments: call.arguments,
  }));
}

function sentMessages(value: unknown): SentMessage[] | null {
  if (!Array.isArray(value) || !value.every(isRecord)) return null;
  return value.map((message) => ({
    role: String(message.role ?? ''),
    content: message.content,
    toolCalls: toolRequests(message.toolCalls),
    toolCallId:
      typeof message.toolCallId === 'string' ? message.toolCallId : null,
  }));
}

// --- Small pieces

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 font-medium text-muted-foreground text-xs uppercase tracking-wider">
      {children}
    </h3>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-0.5 truncate font-medium text-sm tabular-nums">
        {value}
      </p>
    </div>
  );
}

/** A tool the model asked for, with the arguments it chose. */
function ToolRequestCard({ call }: { call: ToolRequest }) {
  return (
    <div className="rounded-lg border">
      <p className="flex items-center gap-2 border-b px-3 py-2 text-sm">
        <Wrench aria-hidden className="size-3.5 text-amber-500" />
        Asked for <span className="font-medium font-mono">{call.name}</span>
      </p>
      <JsonView
        value={call.arguments}
        className="[&_pre]:rounded-none [&_pre]:border-0"
      />
    </div>
  );
}

/** One message of the conversation the model was sent. */
function MessageRow({
  message,
  toolNames,
}: {
  message: SentMessage;
  toolNames: Map<string, string>;
}) {
  const who =
    message.role === 'user'
      ? 'Broker'
      : message.role === 'assistant'
        ? 'Assistant'
        : message.role === 'tool'
          ? 'Tool result'
          : message.role;
  const toolName = message.toolCallId
    ? toolNames.get(message.toolCallId)
    : undefined;
  const text = typeof message.content === 'string' ? message.content : '';

  return (
    <li className="grid gap-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-3">
      <div className="pt-0.5">
        <span
          className={cn(
            'inline-block rounded-md px-1.5 py-0.5 font-medium text-xs',
            message.role === 'user' && 'bg-muted text-foreground',
            message.role === 'assistant' && 'bg-primary/10 text-primary',
            message.role === 'tool' &&
              'bg-amber-500/10 text-amber-700 dark:text-amber-400'
          )}
        >
          {who}
        </span>
        {toolName && (
          <p className="mt-1 truncate font-mono text-muted-foreground text-xs">
            {toolName}
          </p>
        )}
      </div>
      <div className="min-w-0 space-y-2">
        {message.role === 'tool' ? (
          <JsonView value={message.content} className="[&_pre]:max-h-48" />
        ) : (
          text && (
            <div className="rounded-lg border bg-card px-3 py-2 text-sm">
              <Markdown>{text}</Markdown>
            </div>
          )
        )}
        {message.toolCalls.map((call) => (
          <ToolRequestCard key={call.id} call={call} />
        ))}
      </div>
    </li>
  );
}

// --- The right-hand side

function ReplyPanel({ trace }: { trace: Trace }) {
  const [showSystem, setShowSystem] = useState(false);
  return (
    <div className="space-y-6">
      {trace.error && (
        <div className="rounded-lg border border-red-400/60 bg-red-500/5 p-3">
          <p className="font-medium text-red-600 text-sm dark:text-red-400">
            The reply failed
          </p>
          <p className="mt-1 break-words font-mono text-xs">{trace.error}</p>
        </div>
      )}

      <div>
        <SectionTitle>The broker asked</SectionTitle>
        <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          {trace.input}
        </div>
      </div>

      <div>
        <SectionTitle>The assistant answered</SectionTitle>
        {trace.output ? (
          <div className="rounded-lg border bg-card px-4 py-3 text-sm">
            <Markdown>{trace.output}</Markdown>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed px-3 py-2 text-muted-foreground text-sm">
            Nothing was shown to the broker.
          </p>
        )}
      </div>

      <div>
        <button
          type="button"
          aria-expanded={showSystem}
          onClick={() => setShowSystem(!showSystem)}
          className="flex items-center gap-1.5 font-medium text-muted-foreground text-xs uppercase tracking-wider hover:text-foreground"
        >
          <ChevronDown
            aria-hidden
            className={cn(
              'size-3.5 transition-transform',
              !showSystem && '-rotate-90'
            )}
          />
          Instructions the model was given (prompt{' '}
          {promptLabel(trace.promptVersion)})
        </button>
        {showSystem && <JsonView value={trace.system} className="mt-2" />}
      </div>
    </div>
  );
}

function StepPanel({ step }: { step: Observation }) {
  const isModel = step.type === 'generation';
  const messages = isModel ? sentMessages(step.input) : null;
  const output = isRecord(step.output) ? step.output : null;
  const text = typeof output?.text === 'string' ? output.text : '';
  const asked = toolRequests(output?.toolCalls);

  // To label each tool result with the tool that produced it.
  const toolNames = new Map<string, string>();
  for (const message of messages ?? []) {
    for (const call of message.toolCalls) toolNames.set(call.id, call.name);
  }

  return (
    <div className="space-y-6">
      {step.status === 'error' && (
        <div className="rounded-lg border border-red-400/60 bg-red-500/5 p-3">
          <p className="font-medium text-red-600 text-sm dark:text-red-400">
            {isModel ? 'The model call failed' : 'The tool reported an error'}
          </p>
          {step.error && (
            <p className="mt-1 break-words font-mono text-xs">{step.error}</p>
          )}
        </div>
      )}

      {isModel ? (
        <>
          <div>
            <SectionTitle>
              Sent to the model
              {messages && ` · ${messages.length} messages`}
            </SectionTitle>
            {messages ? (
              <ol className="space-y-3">
                {messages.map((message, index) => (
                  <MessageRow
                    // The conversation is fixed once recorded.
                    // biome-ignore lint/suspicious/noArrayIndexKey: static list
                    key={index}
                    message={message}
                    toolNames={toolNames}
                  />
                ))}
              </ol>
            ) : (
              <JsonView value={step.input} />
            )}
          </div>
          {step.status === 'ok' && (
            <div>
              <SectionTitle>The model wrote back</SectionTitle>
              {output ? (
                <div className="space-y-2">
                  {text && (
                    <div className="rounded-lg border bg-card px-4 py-3 text-sm">
                      <Markdown>{text}</Markdown>
                    </div>
                  )}
                  {asked.map((call) => (
                    <ToolRequestCard key={call.id} call={call} />
                  ))}
                  {!text && asked.length === 0 && (
                    <p className="text-muted-foreground text-sm">Nothing.</p>
                  )}
                </div>
              ) : (
                <JsonView value={step.output} />
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <div>
            <SectionTitle>Arguments</SectionTitle>
            <JsonView value={step.input} />
          </div>
          <div>
            <SectionTitle>Result</SectionTitle>
            <JsonView value={step.output} className="[&_pre]:max-h-[32rem]" />
          </div>
        </>
      )}
    </div>
  );
}

// --- The left-hand side

/**
 * One line of the timeline. The bar shows when the step ran within the
 * whole reply and how long it took.
 */
function TimelineItem({
  step,
  trace,
  active,
  onSelect,
}: {
  step: Observation;
  trace: Trace;
  active: boolean;
  onSelect: () => void;
}) {
  const isModel = step.type === 'generation';
  const total = Math.max(trace.durationMs, 1);
  const offset = Date.parse(step.startedAt) - Date.parse(trace.startedAt);
  const left = Math.min(Math.max((offset / total) * 100, 0), 98);
  const width = Math.min(
    Math.max((step.durationMs / total) * 100, 2),
    100 - left
  );
  const failed = step.status === 'error';

  return (
    <li>
      <button
        type="button"
        aria-current={active}
        onClick={onSelect}
        className={cn(
          'w-full rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors',
          active ? 'border-border bg-card shadow-sm' : 'hover:bg-muted/60'
        )}
      >
        <span className="flex items-center gap-2">
          <span
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-md',
              failed
                ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                : isModel
                  ? 'bg-primary/10 text-primary'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            )}
          >
            {isModel ? (
              <Sparkles aria-hidden className="size-3.5" />
            ) : (
              <Wrench aria-hidden className="size-3.5" />
            )}
          </span>
          <span className="min-w-0 flex-1 truncate font-medium text-sm">
            {isModel ? 'Model call' : step.name}
          </span>
          <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
            {formatDuration(step.durationMs)}
          </span>
        </span>
        <span className="mt-2 block h-1.5 rounded-full bg-muted">
          <span
            className={cn(
              'block h-full rounded-full',
              failed ? 'bg-red-500' : isModel ? 'bg-primary' : 'bg-amber-500'
            )}
            style={{ marginLeft: `${left}%`, width: `${width}%` }}
          />
        </span>
        <span className="mt-1.5 block truncate text-muted-foreground text-xs">
          {failed
            ? 'Failed'
            : isModel
              ? step.inputTokens === null && step.outputTokens === null
                ? step.name
                : `${formatCount(step.inputTokens ?? 0)} in · ${formatCount(step.outputTokens ?? 0)} out`
              : 'Tool run'}
        </span>
      </button>
    </li>
  );
}

/**
 * The page for one trace: what was asked, and on the left every step the
 * assistant took to answer; choosing a step shows what went in and out.
 */
export function TraceDetail({ id }: { id: string }) {
  const [selected, setSelected] = useState<Selected>('reply');
  const query = useQuery({
    queryKey: ['trace', id],
    queryFn: () => fetchTrace(id),
    retry: false,
  });
  const trace = query.data;
  const step =
    typeof selected === 'number' ? trace?.observations[selected] : undefined;
  const firstText = trace?.observations.find(
    (item) => item.firstTokenMs !== null
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/admin/traces">
          <ArrowLeft aria-hidden className="size-4" />
          All traces
        </Link>
      </Button>

      {query.isPending && (
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      )}

      {query.isError && (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <p className="font-medium">
            {query.error instanceof ApiError && query.error.status === 404
              ? 'This trace does not exist'
              : 'Could not load the trace'}
          </p>
        </div>
      )}

      {trace && (
        <>
          <div>
            <h1 className="line-clamp-2 font-semibold text-2xl tracking-tight">
              {trace.input}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted-foreground text-sm">
              <StatusBadge status={trace.status} />
              <span>{formatTime(trace.startedAt)}</span>
              <span aria-hidden>·</span>
              <span>
                {trace.userName} ({trace.userEmail})
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border lg:grid-cols-5 [&>*]:bg-card">
            <Metric label="Took" value={formatDuration(trace.durationMs)} />
            <Metric
              label="First text after"
              value={
                firstText?.firstTokenMs == null
                  ? '—'
                  : formatDuration(
                      Date.parse(firstText.startedAt) -
                        Date.parse(trace.startedAt) +
                        firstText.firstTokenMs
                    )
              }
            />
            <Metric
              label="Tokens"
              value={
                trace.inputTokens === null && trace.outputTokens === null
                  ? '—'
                  : `${formatCount(trace.inputTokens ?? 0)} in · ${formatCount(trace.outputTokens ?? 0)} out`
              }
            />
            <Metric label="Model" value={trace.model ?? '—'} />
            <Link
              href="/admin/prompt"
              className="col-span-2 transition-colors hover:!bg-muted lg:col-span-1"
            >
              <Metric
                label="Prompt version"
                value={promptLabel(trace.promptVersion)}
              />
            </Link>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
            <nav
              aria-label="Steps"
              className="rounded-xl border bg-muted/30 p-2 lg:sticky lg:top-4"
            >
              <ol className="space-y-1">
                <li>
                  <button
                    type="button"
                    aria-current={selected === 'reply'}
                    onClick={() => setSelected('reply')}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors',
                      selected === 'reply'
                        ? 'border-border bg-card shadow-sm'
                        : 'hover:bg-muted/60'
                    )}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                      <MessageSquareText aria-hidden className="size-3.5" />
                    </span>
                    <span className="flex-1 font-medium text-sm">
                      Question and answer
                    </span>
                  </button>
                </li>
                {trace.observations.map((item, index) => (
                  <TimelineItem
                    key={item.id}
                    step={item}
                    trace={trace}
                    active={selected === index}
                    onSelect={() => setSelected(index)}
                  />
                ))}
              </ol>
              <p className="px-3 pt-2 pb-1 text-muted-foreground text-xs">
                {trace.generations} model{' '}
                {trace.generations === 1 ? 'call' : 'calls'} · {trace.toolCalls}{' '}
                tool {trace.toolCalls === 1 ? 'run' : 'runs'}
              </p>
            </nav>

            <section className="min-w-0 rounded-xl border bg-background p-4 sm:p-5">
              {step ? (
                <>
                  <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b pb-3">
                    <h2 className="font-semibold">
                      {step.type === 'generation' ? 'Model call' : 'Tool run'}{' '}
                      <span className="font-mono font-normal text-muted-foreground text-sm">
                        {step.name}
                      </span>
                    </h2>
                    <p className="text-muted-foreground text-xs tabular-nums">
                      {formatDuration(step.durationMs)}
                      {step.firstTokenMs !== null &&
                        ` · first text after ${formatDuration(step.firstTokenMs)}`}
                    </p>
                  </div>
                  <StepPanel step={step} />
                </>
              ) : (
                <ReplyPanel trace={trace} />
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
