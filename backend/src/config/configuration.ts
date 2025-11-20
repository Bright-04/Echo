import { registerAs } from '@nestjs/config';

export const configuration = registerAs('app', () => ({
  port: parseInt(process.env.PORT || '4000', 10),
  nextAuthSecret: process.env.NEXTAUTH_SECRET,
  databaseUrl: process.env.DATABASE_URL,
}));

export type AppConfig = ReturnType<typeof configuration> extends () => infer R ? R : never;

export default configuration;
