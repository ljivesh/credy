// PrismaClient and ConfigService must be real imports, not `import type`:
// NestJS injects them.
import { PrismaClient } from '@credy/db';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

/** The UTC date of `at`, as YYYY-MM-DD. */
export function usageDay(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/**
 * The daily cap on assistant messages per user. The model runs on the
 * operator's key and sign-up is open, so without a cap one account could
 * run up the bill.
 */
@Injectable()
export class UsageService {
  private readonly limit: number;

  constructor(
    private readonly prisma: PrismaClient,
    config: ConfigService<Env, true>
  ) {
    this.limit = config.get('ASSISTANT_DAILY_LIMIT', { infer: true });
  }

  /**
   * Counts one message for the user today, or throws a 429 if today's
   * allowance is used up. Call it before the model is asked.
   *
   * The count goes up in one statement, so two requests at the same moment
   * cannot both take the last message. A refused message is counted too,
   * which changes nothing: the user is already over.
   */
  async take(userId: string, now = new Date()): Promise<void> {
    if (this.limit === 0) return;
    const day = usageDay(now);
    const { count } = await this.prisma.assistantUsage.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day, count: 1 },
      update: { count: { increment: 1 } },
      select: { count: true },
    });
    if (count > this.limit) {
      throw new HttpException(
        `You have used today's ${this.limit} assistant messages. The limit resets at midnight UTC.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
  }
}
