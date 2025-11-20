import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import * as dotenv from 'dotenv';
import { AppModule } from './app.module';
import { authMiddleware } from './auth/auth.middleware';

dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(json());

  // Apply JWT auth middleware to protected API routes
  const server = app.getHttpAdapter().getInstance();
  server.use('/api/protected', authMiddleware);

  const port = process.env.PORT ? Number(process.env.PORT) : 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Backend listening on http://localhost:${port}`);
}

bootstrap();
