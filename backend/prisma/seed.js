#!/usr/bin/env node
/**
 * Simple Prisma seed script for local development.
 * Creates demo users, a demo server, a 'general' channel and a welcome message.
 */
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Running seed...');

  // Create or ensure demo users
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: { email: 'admin@example.com', name: 'Admin' },
  });

  await prisma.user.upsert({
    where: { email: 'you@example.com' },
    update: {},
    create: { email: 'you@example.com', name: 'You' },
  });

  // Create a demo server (no unique constraint on name, so use findFirst/create)
  let server = await prisma.server.findFirst({ where: { name: 'Demo Server' } });
  if (!server) {
    server = await prisma.server.create({ data: { name: 'Demo Server', ownerId: admin.id } });
    console.log('Created server:', server.id);

    // Create ServerMember with OWNER role for admin
    await prisma.serverMember.create({
      data: {
        userId: admin.id,
        serverId: server.id,
        role: 'OWNER',
      },
    });
    console.log('Created ServerMember for admin as OWNER');
  }

  // Create or find a 'general' channel for the demo server
  let channel = await prisma.channel.findFirst({ where: { name: 'general', serverId: server.id } });
  if (!channel) {
    channel = await prisma.channel.create({
      data: { serverId: server.id, name: 'general', type: 'text' },
    });
  }

  // Create a welcome message
  const existing = await prisma.message.findFirst({ where: { channelId: channel.id } });
  if (!existing) {
    const msg = await prisma.message.create({
      data: {
        channelId: channel.id,
        authorId: admin.id,
        content: 'Welcome to Echo! This is a seeded demo message.',
      },
    });
    console.log('Created message:', msg.id);
  } else {
    console.log('Message already exists, skipping create.');
  }

  console.log('Seed complete: server=', server.id, 'channel=', channel.id);
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error('Seed error', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
