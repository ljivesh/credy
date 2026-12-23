// PrismaClient and ConfigService must be real imports, not `import type`:
// they are used as injection tokens at runtime.
import { PrismaClient } from '@credy/db';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import type { Env } from '../config/env.js';
import { AUTH, createAuth } from './auth.js';
import { MeController } from './me.controller.js';
import { SessionGuard } from './session.guard.js';

@Module({
  controllers: [MeController],
  providers: [
    {
      provide: AUTH,
      inject: [PrismaClient, ConfigService],
      useFactory: (db: PrismaClient, config: ConfigService<Env, true>) =>
        createAuth(
          db,
          config.get('BETTER_AUTH_SECRET', { infer: true }),
          config.get('BETTER_AUTH_URL', { infer: true })
        ),
    },
    // APP_GUARD applies the guard to every route in the application.
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AUTH],
})
export class AuthModule {}
