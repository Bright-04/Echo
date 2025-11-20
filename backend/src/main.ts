import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import { AppModule } from './app.module';
import { ConfigType } from '@nestjs/config';
import { configuration } from './config/configuration';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(json());
  // Protected routes are secured using NestJS Guards (JwtAuthGuard).

  const appConfig = app.get<ConfigType<typeof configuration>>(configuration.KEY);
  const port = appConfig?.port || 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Backend listening on http://localhost:${port}`);
}

bootstrap();
