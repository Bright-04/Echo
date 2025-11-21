/* eslint-disable @typescript-eslint/no-var-requires */
const { PrismaClient } = require('@prisma/client');
(async () => {
  const p = new PrismaClient();
  try {
    await p.$connect();
    const servers = await p.server.findMany();
    const channels = await p.channel.findMany();
    console.log('servers:', JSON.stringify(servers, null, 2));
    console.log('channels:', JSON.stringify(channels, null, 2));
  } catch (e) {
    console.error('ERROR', e);
    process.exitCode = 1;
  } finally {
    await p.$disconnect();
  }
})();
