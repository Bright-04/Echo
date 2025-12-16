import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

(async () => {
  try {
    const messages = await prisma.message.findMany({
      include: { author: true },
      take: 3,
    });
    console.log('Messages:', JSON.stringify(messages, null, 2));
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
})();
