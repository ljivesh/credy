import type { TraceStatus } from '@credy/schemas';

/** Token counts for one model call, as the provider reported them. */
export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

/** One step, ready to store. */
export interface RecordedObservation {
  type: 'generation' | 'tool';
  name: string;
  status: 'ok' | 'error';
  error: string | null;
  input: unknown;
  output: unknown;
  inputTokens: number | null;
  outputTokens: number | null;
  firstTokenMs: number | null;
  startedAt: Date;
  durationMs: number;
}

/** A finished trace, ready to store. */
export interface RecordedTrace {
  userId: string;
  conversationId: string;
  input: string;
  output: string;
  status: TraceStatus;
  error: string | null;
  model: string | null;
  system: string;
  promptVersion: number;
  inputTokens: number | null;
  outputTokens: number | null;
  startedAt: Date;
  durationMs: number;
  observations: RecordedObservation[];
}

/** A model call that is under way. End it exactly once. */
export interface OpenGeneration {
  /** Call when the first text arrives; later calls are ignored. */
  firstToken(): void;
  end(output: unknown, usage: TokenUsage | null): void;
  fail(error: unknown): void;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Collects what happens during one assistant reply: each call to the model
 * and each tool run, in order, with timings. It only holds the data in
 * memory; TracesService stores the result once, when the reply ends, so
 * recording adds no database work while the reply is streaming.
 */
export class TraceRecorder {
  private readonly startedAt = new Date();
  private readonly startedTick = performance.now();
  private readonly observations: RecordedObservation[] = [];

  constructor(
    private readonly details: {
      userId: string;
      conversationId: string;
      /** The broker's question. */
      input: string;
      system: string;
      /** Which prompt version `system` was built from. */
      promptVersion: number;
      model: string | null;
    }
  ) {}

  /** Starts timing a call to the model. `messages` is what it was sent. */
  generation(messages: unknown): OpenGeneration {
    const startedAt = new Date();
    const startedTick = performance.now();
    let firstTokenMs: number | null = null;
    const elapsed = () => Math.round(performance.now() - startedTick);

    const add = (
      status: 'ok' | 'error',
      output: unknown,
      usage: TokenUsage | null,
      error: string | null
    ) =>
      this.observations.push({
        type: 'generation',
        name: this.details.model ?? 'model',
        status,
        error,
        input: messages,
        output,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null,
        firstTokenMs,
        startedAt,
        durationMs: elapsed(),
      });

    return {
      firstToken: () => {
        firstTokenMs ??= elapsed();
      },
      end: (output, usage) => add('ok', output, usage, null),
      fail: (error) => add('error', null, null, message(error)),
    };
  }

  /** Records a tool run that has finished. */
  tool(run: {
    name: string;
    arguments: unknown;
    result: unknown;
    ok: boolean;
    startedAt: Date;
    durationMs: number;
  }): void {
    this.observations.push({
      type: 'tool',
      name: run.name,
      status: run.ok ? 'ok' : 'error',
      error: null,
      input: run.arguments,
      output: run.result,
      inputTokens: null,
      outputTokens: null,
      firstTokenMs: null,
      startedAt: run.startedAt,
      durationMs: run.durationMs,
    });
  }

  /** The whole trace. `output` is the text the broker was shown. */
  finish(status: TraceStatus, output: string, error?: unknown): RecordedTrace {
    const counted = this.observations.filter(
      (step) => step.inputTokens !== null || step.outputTokens !== null
    );
    const sum = (pick: (step: RecordedObservation) => number | null) =>
      counted.length === 0
        ? null
        : counted.reduce((total, step) => total + (pick(step) ?? 0), 0);

    return {
      ...this.details,
      output,
      status,
      error: error === undefined ? null : message(error),
      inputTokens: sum((step) => step.inputTokens),
      outputTokens: sum((step) => step.outputTokens),
      startedAt: this.startedAt,
      durationMs: Math.round(performance.now() - this.startedTick),
      observations: this.observations,
    };
  }
}
