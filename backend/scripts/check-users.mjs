import { PrismaClient } from '@prisma/client';

(async () => {
  const p = new PrismaClient();
  try {
    await p.$connect();

    const users = await p.user.findMany();
    console.log('Users:', JSON.stringify(users, null, 2));

    const serverMembers = await p.serverMember.findMany({
      include: {
        user: true,
        server: true,
      },
    });
    console.log('\nServer Members:', JSON.stringify(serverMembers, null, 2));
  } catch (e) {
    console.error('ERROR', e);
    process.exitCode = 1;
  } finally {
    await p.$disconnect();
  }
})();
