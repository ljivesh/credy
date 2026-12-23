import { PrismaClient } from '@credy/db';
import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Public } from '../auth/decorators.js';

// Open to everyone: uptime checks and load balancers are not signed in.
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly db: PrismaClient) {}

  /** Liveness: the process is up. */
  @Get()
  check() {
    return { status: 'ok' };
  }

  /** Readiness: the database answers a query. */
  @Get('db')
  async checkDatabase() {
    try {
      await this.db.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database is unreachable');
    }
    return { status: 'ok' };
  }
}
