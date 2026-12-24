// PrismaClient must be a real import, not `import type`: NestJS injects it.
import { Prisma, PrismaClient } from '@credy/db';
import {
  observationTypeSchema,
  type Trace,
  type TraceListQuery,
  type TracePage,
  type TraceStats,
  type TraceSummary,
  TRACE_STATS_DAYS,
  traceStatusSchema,
} from '@credy/schemas';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { RecordedTrace } from './trace-recorder.js';

/** A value for a JSON column. Prisma wants its own marker for JSON null. */
function toJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  // Round-tripped so Prisma gets plain JSON (no undefined, no class objects).
  const plain = value === undefined ? null : JSON.parse(JSON.stringify(value));
  return plain === null ? Prisma.JsonNull : plain;
}

// What every query selects to build a list row.
const summaryFields = {
  id: true,
  startedAt: true,
  durationMs: true,
  status: true,
  conversationId: true,
  input: true,
  model: true,
  promptVersion: true,
  inputTokens: true,
  outputTokens: true,
  user: { select: { name: true, email: true } },
  // Only the type: enough to count model calls and tool runs.
  observations: { select: { type: true } },
} as const;

type SummaryRow = Prisma.TraceGetPayload<{ select: typeof summaryFields }>;

function toSummary(row: SummaryRow): TraceSummary {
  const count = (type: string) =>
    row.observations.filter((step) => step.type === type).length;
  return {
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    durationMs: row.durationMs,
    // Parsed, not cast: the column is plain text.
    status: traceStatusSchema.parse(row.status),
    userName: row.user.name,
    userEmail: row.user.email,
    conversationId: row.conversationId,
    input: row.input,
    model: row.model,
    promptVersion: row.promptVersion,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    generations: count('generation'),
    toolCalls: count('tool'),
  };
}

/** Stores assistant traces and reads them back for the admin pages. */
@Injectable()
export class TracesService {
  private readonly logger = new Logger(TracesService.name);

  constructor(private readonly db: PrismaClient) {}

  /**
   * Stores a finished trace. Never throws: a trace that cannot be stored
   * is logged and dropped, so tracing cannot break a reply.
   */
  async save(trace: RecordedTrace): Promise<void> {
    const { observations, ...fields } = trace;
    try {
      await this.db.trace.create({
        data: {
          ...fields,
          observations: {
            create: observations.map((step, position) => ({
              ...step,
              position,
              input: toJson(step.input),
              output: toJson(step.output),
            })),
          },
        },
      });
    } catch (error) {
      this.logger.error('A trace could not be stored', error);
    }
  }

  /** Every user's traces, newest first, a page at a time. */
  async list({
    cursor,
    limit,
    status,
    promptVersion,
  }: TraceListQuery): Promise<TracePage> {
    const rows = await this.db.trace.findMany({
      where: { status, promptVersion },
      // id breaks ties between traces that started in the same millisecond.
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      // One more than asked for, to know whether there is a next page.
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: summaryFields,
    });
    const page = rows.slice(0, limit);
    return {
      traces: page.map(toSummary),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  /** Totals over the last TRACE_STATS_DAYS days, all users. */
  async stats(now = new Date()): Promise<TraceStats> {
    const since = new Date(now.getTime() - TRACE_STATS_DAYS * 86_400_000);
    const groups = await this.db.trace.groupBy({
      by: ['status'],
      where: { startedAt: { gte: since } },
      _count: { _all: true },
      _sum: { durationMs: true, inputTokens: true, outputTokens: true },
    });
    const count = (status: string) =>
      groups.find((group) => group.status === status)?._count._all ?? 0;
    const sum = (pick: (group: (typeof groups)[number]) => number | null) =>
      groups.reduce((total, group) => total + (pick(group) ?? 0), 0);
    const total = sum((group) => group._count._all);
    return {
      days: TRACE_STATS_DAYS,
      total,
      failed: count('error'),
      stopped: count('stopped'),
      averageDurationMs:
        total === 0
          ? null
          : Math.round(sum((group) => group._sum.durationMs) / total),
      inputTokens: sum((group) => group._sum.inputTokens),
      outputTokens: sum((group) => group._sum.outputTokens),
    };
  }

  async get(id: string): Promise<Trace> {
    const row = await this.db.trace.findUnique({
      where: { id },
      select: {
        ...summaryFields,
        output: true,
        error: true,
        system: true,
        observations: { orderBy: { position: 'asc' } },
      },
    });
    if (!row) throw new NotFoundException('Trace not found');
    return {
      ...toSummary(row),
      output: row.output,
      error: row.error,
      system: row.system,
      observations: row.observations.map((step) => ({
        id: step.id,
        type: observationTypeSchema.parse(step.type),
        name: step.name,
        status: step.status === 'ok' ? 'ok' : 'error',
        error: step.error,
        input: step.input,
        output: step.output,
        inputTokens: step.inputTokens,
        outputTokens: step.outputTokens,
        firstTokenMs: step.firstTokenMs,
        startedAt: step.startedAt.toISOString(),
        durationMs: step.durationMs,
      })),
    };
  }
}
