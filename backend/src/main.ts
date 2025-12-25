import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import { AppModule } from './app.module';
import { ConfigType } from '@nestjs/config';
import { configuration } from './config/configuration';
import { ValidationPipe } from '@nestjs/common';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Enable global validation for incoming DTOs
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Enable logging interceptor for debugging
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.use(json());

  // Serve static files from uploads directory
  const uploadsDir = join(process.cwd(), 'uploads');
  if (!existsSync(uploadsDir)) {
    mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir));

  // Enable CORS for frontend during development. Honor NEXT_PUBLIC_BACKEND_URL if provided.
  const frontendOrigin =
    process.env.NEXT_PUBLIC_FRONTEND_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
  app.enableCors({ origin: frontendOrigin, credentials: true });
  // Protected routes are secured using NestJS Guards (JwtAuthGuard).

  const appConfig = app.get<ConfigType<typeof configuration>>(configuration.KEY);
  const port = appConfig?.port || 4000;
  // Listen on 0.0.0.0 to accept connections from outside Docker container
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`Backend listening on http://0.0.0.0:${port}`);
}

bootstrap();
