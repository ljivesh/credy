import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // No CORS: browsers reach the API through the web app's /api/backend
  // proxy, never directly.
  // Reject request bodies with unknown or invalid fields once DTOs exist.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })
  );
  // Lets PrismaModule close its connections on SIGTERM / SIGINT.
  app.enableShutdownHooks();

  await app.listen(config.get('API_PORT', { infer: true }));
}

await bootstrap();
