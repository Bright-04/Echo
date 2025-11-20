import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * PrismaService wraps PrismaClient and integrates with Nest lifecycle.
 * Purpose: provide a singleton PrismaClient instance for injection.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    try {
      const dbUrl = process.env.DATABASE_URL;
      // Only auto-connect when using SQLite file URLs (tests set `file:...`).
      // If DATABASE_URL is unset or points to a non-file URL (e.g. Postgres), skip connect here.
      if (!dbUrl) {
        // eslint-disable-next-line no-console
        console.debug('PrismaService: DATABASE_URL not set, skipping $connect()');
        return;
      }

      if (typeof dbUrl === 'string' && dbUrl.startsWith('file:')) {
        await this.$connect();
        return;
      }

      // DATABASE_URL exists but is not a SQLite file URL — tests may configure DB per-suite.
      // Skip connecting to avoid Prisma validation errors when the datasource provider is sqlite.
      // eslint-disable-next-line no-console
      console.debug(
        'PrismaService: DATABASE_URL is present but not a SQLite file URL, skipping $connect()',
      );
      return;
    } catch (err) {
      // Best-effort: don't crash the whole test run if Prisma can't connect here.
      // eslint-disable-next-line no-console
      console.debug('PrismaService: $connect() skipped or failed:', (err as Error).message ?? err);
    }
  }

  async onModuleDestroy() {
    try {
      await this.$disconnect();
    } catch (err) {
      // ignore disconnect errors during test teardown
      // eslint-disable-next-line no-console
      console.debug('PrismaService: $disconnect() failed:', (err as Error).message ?? err);
    }
  }
}

export default PrismaService;
