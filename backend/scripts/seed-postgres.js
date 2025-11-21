/* eslint-disable @typescript-eslint/no-var-requires */
const { PrismaClient } = require('@prisma/client');
(async () => {
  const p = new PrismaClient();
  try {
    await p.$connect();
    // create a server and channel if none exist
    const servers = await p.server.findMany();
    if (servers.length === 0) {
      const server = await p.server.create({
        data: { name: 'Local Seed Server', ownerId: 'seed-owner' },
      });
      console.log('Created server:', server.id);
      const channel = await p.channel.create({ data: { serverId: server.id, name: 'general' } });
      console.log('Created channel:', channel.id);
    } else {
      console.log('Servers already exist:', servers.length);
    }
  } catch (e) {
    console.error('Seed error', e);
    process.exitCode = 1;
  } finally {
    await p.$disconnect();
  }
})();
