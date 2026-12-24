import {
  type Trace,
  type TraceListQuery,
  type TracePage,
  type TraceStats,
  traceListQuerySchema,
} from '@credy/schemas';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { AdminOnly } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
// TracesService must be a real import, not `import type`: NestJS injects it.
import { TracesService } from './traces.service.js';

/**
 * What the assistant did, for admins: every reply with the model calls and
 * tool runs behind it. Traces hold full prompts and client figures from
 * every user, so the whole controller is admin-only.
 */
@AdminOnly()
@Controller('admin/traces')
export class TracesController {
  constructor(private readonly traces: TracesService) {}

  /**
   * Newest first. `?limit=`, `?cursor=` (from `nextCursor`), `?status=`,
   * `?promptVersion=`.
   */
  @Get()
  list(
    @Query(new ZodValidationPipe(traceListQuerySchema)) query: TraceListQuery
  ): Promise<TracePage> {
    return this.traces.list(query);
  }

  /** Totals for the last week. Declared before `:id` so it is not an id. */
  @Get('stats')
  stats(): Promise<TraceStats> {
    return this.traces.stats();
  }

  /** One trace with every step, in order. */
  @Get(':id')
  get(@Param('id') id: string): Promise<Trace> {
    return this.traces.get(id);
  }
}
