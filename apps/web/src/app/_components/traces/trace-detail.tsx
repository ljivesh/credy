'use client';

import type { Observation, Trace } from '@credy/schemas';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Markdown } from '@/app/_components/prompt-kit/markdown';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { ApiError, fetchTrace } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatCount, formatDuration, formatTime, promptLabel } from './format';
import { JsonView } from './json-view';
import { StatusText } from './status-badge';

/** What is open under the timeline: the whole reply, or one step. */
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

// --- The timeline

// Gaps between the marks on the time ruler, in milliseconds.
const TICK_STEPS = [
  10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 30_000, 60_000,
  120_000, 300_000,
];

/** Marks for the ruler: at most five, on round numbers. */
function ticks(total: number): number[] {
  const step =
    TICK_STEPS.find((gap) => total / gap <= 5) ?? Math.ceil(total / 5);
  const marks: number[] = [];
  // A mark at the very end would have no room for its label.
  for (let at = 0; at < total * 0.95; at += step) marks.push(at);
  return marks;
}

/** "0", "500 ms", "5 s": a mark on the ruler. */
function tickLabel(ms: number): string {
  if (ms === 0) return '0';
  return ms < 1000 ? `${ms} ms` : `${ms / 1000} s`;
}

const NAME_COLUMN = 'w-32 shrink-0 truncate px-3 sm:w-64';
const TIME_COLUMN = 'w-16 shrink-0 px-3 text-right tabular-nums';

function Row({
  name,
  mono,
  barClass,
  start,
  duration,
  total,
  marks,
  active,
  onSelect,
}: {
  name: string;
  /** For a tool's name, which is an identifier. */
  mono?: boolean;
  barClass: string;
  /** Milliseconds after the reply began. */
  start: number;
  duration: number;
  total: number;
  marks: number[];
  active: boolean;
  onSelect: () => void;
}) {
  const left = Math.min(Math.max((start / total) * 100, 0), 99.5);
  const width = Math.min(Math.max((duration / total) * 100, 0.5), 100 - left);
  return (
    <li>
      <button
        type="button"
        aria-current={active}
        onClick={onSelect}
        className={cn(
          'flex h-9 w-full items-center border-t text-left text-sm transition-colors',
          active ? 'bg-muted' : 'hover:bg-muted/50'
        )}
      >
        <span className={NAME_COLUMN}>
          <span
            className={cn(active && 'font-medium', mono && 'font-mono text-xs')}
          >
            {name}
          </span>
        </span>
        <span className="relative h-full min-w-0 flex-1 border-l">
          {marks.slice(1).map((mark) => (
            <span
              key={mark}
              aria-hidden
              className="absolute inset-y-0 border-l border-dashed"
              style={{ left: `${(mark / total) * 100}%` }}
            />
          ))}
          <span
            className={cn('absolute top-3 h-3 rounded-sm', barClass)}
            style={{ left: `${left}%`, width: `${width}%` }}
          />
        </span>
        <span className={cn(TIME_COLUMN, 'text-muted-foreground text-xs')}>
          {formatDuration(duration)}
        </span>
      </button>
    </li>
  );
}

function Timeline({
  trace,
  selected,
  onSelect,
}: {
  trace: Trace;
  selected: Selected;
  onSelect: (selected: Selected) => void;
}) {
  const total = Math.max(trace.durationMs, 1);
  const marks = ticks(total);
  const began = Date.parse(trace.startedAt);
  let modelCalls = 0;

  return (
    <div>
      <div className="overflow-hidden rounded-lg border">
        <div className="flex h-8 items-center text-muted-foreground text-xs">
          <span className={NAME_COLUMN}>Step</span>
          <span className="relative h-full min-w-0 flex-1 border-l">
            {marks.map((mark) => (
              <span
                key={mark}
                className="absolute top-2 pl-1.5 tabular-nums"
                style={{ left: `${(mark / total) * 100}%` }}
              >
                {tickLabel(mark)}
              </span>
            ))}
          </span>
          <span className={TIME_COLUMN}>Took</span>
        </div>
        <ol>
          <Row
            name="Whole reply"
            barClass="bg-foreground/25"
            start={0}
            duration={trace.durationMs}
            total={total}
            marks={marks}
            active={selected === 'reply'}
            onSelect={() => onSelect('reply')}
          />
          {trace.observations.map((step, index) => {
            const isModel = step.type === 'generation';
            if (isModel) modelCalls++;
            return (
              <Row
                key={step.id}
                name={isModel ? `Model call ${modelCalls}` : step.name}
                mono={!isModel}
                barClass={
                  step.status === 'error'
                    ? 'bg-red-500'
                    : isModel
                      ? 'bg-primary'
                      : 'bg-amber-500'
                }
                start={Date.parse(step.startedAt) - began}
                duration={step.durationMs}
                total={total}
                marks={marks}
                active={selected === index}
                onSelect={() => onSelect(index)}
              />
            );
          })}
        </ol>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 text-muted-foreground text-xs">
        <span>
          <span
            aria-hidden
            className="mr-1.5 inline-block size-2 rounded-sm bg-primary"
          />
          Model call
        </span>
        <span>
          <span
            aria-hidden
            className="mr-1.5 inline-block size-2 rounded-sm bg-amber-500"
          />
          Tool run
        </span>
        <span>
          <span
            aria-hidden
            className="mr-1.5 inline-block size-2 rounded-sm bg-red-500"
          />
          Failed
        </span>
      </p>
    </div>
  );
}

// --- What is shown for the selected row

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 font-medium text-sm">{children}</h3>;
}

function ErrorNote({
  title,
  detail,
}: {
  title: string;
  detail: string | null;
}) {
  return (
    <div className="border-red-500 border-l-2 pl-3">
      <p className="font-medium text-red-600 text-sm dark:text-red-400">
        {title}
      </p>
      {detail && <p className="mt-1 break-words font-mono text-xs">{detail}</p>}
    </div>
  );
}

/** A tool the model asked for, with the arguments it chose. */
function ToolRequestBlock({ call }: { call: ToolRequest }) {
  return (
    <div>
      <p className="mb-1.5 text-muted-foreground text-sm">
        Asks to run{' '}
        <span className="font-mono text-foreground text-xs">{call.name}</span>
      </p>
      <JsonView value={call.arguments} />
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
    <li className="grid gap-1 py-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
      <div className="text-muted-foreground text-sm">
        {who}
        {toolName && (
          <span className="block truncate font-mono text-xs">{toolName}</span>
        )}
      </div>
      <div className="min-w-0 space-y-3 text-sm">
        {message.role === 'tool' ? (
          <JsonView value={message.content} className="[&_pre]:max-h-48" />
        ) : (
          text && <Markdown>{text}</Markdown>
        )}
        {message.toolCalls.map((call) => (
          <ToolRequestBlock key={call.id} call={call} />
        ))}
      </div>
    </li>
  );
}

function ReplyDetail({ trace }: { trace: Trace }) {
  const [showSystem, setShowSystem] = useState(false);
  return (
    <div className="space-y-6">
      {trace.error && (
        <ErrorNote title="The reply failed" detail={trace.error} />
      )}
      <div>
        <Heading>Question</Heading>
        <p className="text-sm">{trace.input}</p>
      </div>
      <div>
        <Heading>Answer shown to the broker</Heading>
        {trace.output ? (
          <div className="text-sm">
            <Markdown>{trace.output}</Markdown>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Nothing was shown.</p>
        )}
      </div>
      <div>
        <button
          type="button"
          aria-expanded={showSystem}
          onClick={() => setShowSystem(!showSystem)}
          className="text-sm underline underline-offset-2"
        >
          {showSystem ? 'Hide' : 'Show'} the instructions the model was given
        </button>
        {showSystem && <JsonView value={trace.system} className="mt-3" />}
      </div>
    </div>
  );
}

function StepDetail({ step }: { step: Observation }) {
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
        <ErrorNote
          title={
            isModel ? 'The model call failed' : 'The tool reported an error'
          }
          detail={step.error}
        />
      )}

      {isModel ? (
        <>
          <div>
            <Heading>
              Sent to the model
              {messages && (
                <span className="font-normal text-muted-foreground">
                  {' '}
                  ({messages.length}{' '}
                  {messages.length === 1 ? 'message' : 'messages'})
                </span>
              )}
            </Heading>
            {messages ? (
              <ol className="divide-y border-y">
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
              <Heading>The model wrote back</Heading>
              {output ? (
                <div className="space-y-3 text-sm">
                  {text && <Markdown>{text}</Markdown>}
                  {asked.map((call) => (
                    <ToolRequestBlock key={call.id} call={call} />
                  ))}
                  {!text && asked.length === 0 && (
                    <p className="text-muted-foreground">Nothing.</p>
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
            <Heading>Arguments</Heading>
            <JsonView value={step.input} />
          </div>
          <div>
            <Heading>Result</Heading>
            <JsonView value={step.output} className="[&_pre]:max-h-[32rem]" />
          </div>
        </>
      )}
    </div>
  );
}

/** "Label value" pairs on one line, for the facts about a reply or step. */
function Facts({ facts }: { facts: [label: string, value: string][] }) {
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
      {facts.map(([label, value]) => (
        <div key={label} className="flex gap-1.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function tokenText(input: number | null, output: number | null): string {
  if (input === null && output === null) return '—';
  return `${formatCount(input ?? 0)} in, ${formatCount(output ?? 0)} out`;
}

/**
 * The page for one trace: the facts, a timeline of every step the
 * assistant took, and under it what went in and out of the chosen step.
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

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        href="/admin/traces"
        className="inline-flex items-center gap-1.5 text-muted-foreground text-sm hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All traces
      </Link>

      {query.isPending && (
        <div className="space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-48 w-full" />
        </div>
      )}

      {query.isError && (
        <p className="py-10 text-center text-muted-foreground text-sm">
          {query.error instanceof ApiError && query.error.status === 404
            ? 'This trace does not exist.'
            : 'Could not load the trace.'}
        </p>
      )}

      {trace && (
        <>
          <div className="space-y-2">
            <h1 className="line-clamp-2 font-semibold text-2xl">
              {trace.input}
            </h1>
            <p className="text-muted-foreground text-sm">
              <StatusText status={trace.status} className="mr-2" />
              {formatTime(trace.startedAt)}, by {trace.userName} (
              {trace.userEmail})
            </p>
            <Facts
              facts={[
                ['Took', formatDuration(trace.durationMs)],
                ['Tokens', tokenText(trace.inputTokens, trace.outputTokens)],
                ['Model', trace.model ?? '—'],
                ['Prompt', promptLabel(trace.promptVersion)],
              ]}
            />
          </div>

          <Timeline trace={trace} selected={selected} onSelect={setSelected} />

          <section className="space-y-4">
            {step ? (
              <>
                <div className="space-y-1.5 border-b pb-3">
                  <h2 className="font-semibold">
                    {step.type === 'generation' ? 'Model call' : 'Tool run'}{' '}
                    <span className="font-mono font-normal text-muted-foreground text-sm">
                      {step.name}
                    </span>
                  </h2>
                  <Facts
                    facts={[
                      ['Took', formatDuration(step.durationMs)],
                      ...(step.type === 'generation'
                        ? ([
                            [
                              'Tokens',
                              tokenText(step.inputTokens, step.outputTokens),
                            ],
                            [
                              'First text after',
                              step.firstTokenMs === null
                                ? '—'
                                : formatDuration(step.firstTokenMs),
                            ],
                          ] as [string, string][])
                        : []),
                    ]}
                  />
                </div>
                <StepDetail step={step} />
              </>
            ) : (
              <>
                <h2 className="border-b pb-3 font-semibold">Whole reply</h2>
                <ReplyDetail trace={trace} />
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
