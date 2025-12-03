import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import { AppModule } from './app.module';
import { ConfigType } from '@nestjs/config';
import { configuration } from './config/configuration';
import { ValidationPipe } from '@nestjs/common';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Enable global validation for incoming DTOs
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Enable logging interceptor for debugging
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.use(json());
  // Enable CORS for frontend during development. Honor NEXT_PUBLIC_BACKEND_URL if provided.
  const frontendOrigin =
    process.env.NEXT_PUBLIC_FRONTEND_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
  app.enableCors({ origin: frontendOrigin, credentials: true });
  // Protected routes are secured using NestJS Guards (JwtAuthGuard).

  const appConfig = app.get<ConfigType<typeof configuration>>(configuration.KEY);
  const port = appConfig?.port || 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Backend listening on http://localhost:${port}`);
}

bootstrap();
