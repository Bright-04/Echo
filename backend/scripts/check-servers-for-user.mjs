import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  const userId = process.env.USER_ID || 'cmjm0ulf50007cfway99wxjd8';
  try {
    await prisma.$connect();
    const servers = await prisma.server.findMany({
      where: { members: { some: { userId } } },
      orderBy: { createdAt: 'asc' },
    });
    console.log('Servers for user', userId, JSON.stringify(servers, null, 2));
  } catch (e) {
    console.error('ERROR', e);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

run();
