import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { CalculatorModule } from './calculator/calculator.module.js';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { LendersModule } from './lenders/lenders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // The monorepo keeps a single .env at the repo root.
      envFilePath: '../../.env',
      validate: validateEnv,
    }),
    PrismaModule,
    AuthModule,
    CalculatorModule,
    HealthModule,
    LendersModule,
  ],
})
export class AppModule {}
