import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { CalculatorModule } from './calculator/calculator.module.js';
import { ChatModule } from './chat/chat.module.js';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { LendersModule } from './lenders/lenders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PromptsModule } from './prompts/prompts.module.js';
import { ScenariosModule } from './scenarios/scenarios.module.js';
import { TracesModule } from './traces/traces.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // The monorepo keeps a single .env at the repo root.
      envFilePath: '../../.env',
      validate: validateEnv,
    }),
    PrismaModule,
    PromptsModule,
    AuthModule,
    CalculatorModule,
    ChatModule,
    HealthModule,
    LendersModule,
    ScenariosModule,
    TracesModule,
  ],
})
export class AppModule {}
