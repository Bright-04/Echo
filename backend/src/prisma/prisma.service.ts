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
      if (!dbUrl) {
        // In some test environments DATABASE_URL is set per-test; skip connect here if absent
        // This prevents Prisma from throwing during module init when tests manage DB setup.
        // eslint-disable-next-line no-console
        console.debug('PrismaService: DATABASE_URL not set, skipping $connect()');
        return;
      }

      await this.$connect();
    } catch (err) {
      // Best-effort: don't crash the whole test run if Prisma can't connect here.
      // Tests that require DB should set DATABASE_URL before creating the testing module.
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
