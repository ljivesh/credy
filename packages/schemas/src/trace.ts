import { z } from 'zod';

/** How a reply ended: answered, failed, or stopped by the broker. */
export const traceStatusSchema = z.enum(['ok', 'error', 'stopped']);
export type TraceStatus = z.infer<typeof traceStatusSchema>;

/** A step of a trace: one call to the model, or one tool run. */
export const observationTypeSchema = z.enum(['generation', 'tool']);
export type ObservationType = z.infer<typeof observationTypeSchema>;

export const observationSchema = z.object({
  id: z.string(),
  type: observationTypeSchema,
  /** The model's name, or the tool's. */
  name: z.string(),
  status: z.enum(['ok', 'error']),
  error: z.string().nullable(),
  /** generation: the messages sent. tool: the arguments. */
  input: z.unknown(),
  /** generation: the text and tool calls. tool: the result. */
  output: z.unknown(),
  inputTokens: z.number().int().nullable(),
  outputTokens: z.number().int().nullable(),
  /** generation only: time until the first text arrived. */
  firstTokenMs: z.number().int().nullable(),
  startedAt: z.iso.datetime(),
  durationMs: z.number().int(),
});
export type Observation = z.infer<typeof observationSchema>;

/** One assistant reply, as a row of the trace list. */
export const traceSummarySchema = z.object({
  id: z.string(),
  startedAt: z.iso.datetime(),
  durationMs: z.number().int(),
  status: traceStatusSchema,
  userName: z.string(),
  userEmail: z.string(),
  conversationId: z.string().nullable(),
  /** The broker's question. */
  input: z.string(),
  model: z.string().nullable(),
  /** The assistant prompt version that was live; 0 is the built-in one. */
  promptVersion: z.number().int(),
  inputTokens: z.number().int().nullable(),
  outputTokens: z.number().int().nullable(),
  /** How many times the model was called, and how many tools ran. */
  generations: z.number().int(),
  toolCalls: z.number().int(),
});
export type TraceSummary = z.infer<typeof traceSummarySchema>;

/** A trace with everything recorded about it. */
export const traceSchema = traceSummarySchema.extend({
  /** The text the broker was shown. */
  output: z.string(),
  error: z.string().nullable(),
  /** The instructions the model was given. */
  system: z.string(),
  observations: z.array(observationSchema),
});
export type Trace = z.infer<typeof traceSchema>;

export const TRACE_PAGE_DEFAULT = 50;
export const TRACE_PAGE_MAX = 100;

export const traceListQuerySchema = z.object({
  /** The id of the last trace of the previous page. */
  cursor: z.string().min(1).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(TRACE_PAGE_MAX)
    .default(TRACE_PAGE_DEFAULT),
  status: traceStatusSchema.optional(),
  /** Only replies answered with this prompt version; 0 is the built-in one. */
  promptVersion: z.coerce.number().int().min(0).optional(),
});
export type TraceListQuery = z.infer<typeof traceListQuerySchema>;

/** A page of traces, newest first. */
export const tracePageSchema = z.object({
  traces: z.array(traceSummarySchema),
  /** Send back as `cursor` for the next page; null on the last one. */
  nextCursor: z.string().nullable(),
});
export type TracePage = z.infer<typeof tracePageSchema>;

/** How many days back the trace totals look. */
export const TRACE_STATS_DAYS = 7;

/** Totals over the last TRACE_STATS_DAYS days, for the top of the list. */
export const traceStatsSchema = z.object({
  days: z.number().int(),
  total: z.number().int(),
  failed: z.number().int(),
  stopped: z.number().int(),
  /** Null when there are no replies in the period. */
  averageDurationMs: z.number().int().nullable(),
  inputTokens: z.number().int(),
  outputTokens: z.number().int(),
});
export type TraceStats = z.infer<typeof traceStatsSchema>;
