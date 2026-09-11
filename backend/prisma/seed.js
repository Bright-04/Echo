#!/usr/bin/env node
/**
 * Demo seed. Runs only when SEED_DEMO=true and the users table is empty.
 * Creates two users, one server, a public and a private channel, and a few
 * messages so a fresh Compose stack has something to show.
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'demo-password';

async function main() {
  if (process.env.SEED_DEMO !== 'true') {
    console.log('seed: SEED_DEMO is not "true", skipping');
    return;
  }

  const existing = await prisma.user.count();
  if (existing > 0) {
    console.log(`seed: ${existing} user(s) already present, skipping`);
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const alice = await prisma.user.create({
    data: { username: 'alice', email: 'alice@example.com', name: 'Alice', password: passwordHash },
  });
  const bob = await prisma.user.create({
    data: { username: 'bob', email: 'bob@example.com', name: 'Bob', password: passwordHash },
  });

  const server = await prisma.server.create({
    data: {
      name: 'Echo Demo',
      description: 'A seeded server to explore Echo.',
      ownerId: alice.id,
      members: {
        create: [
          { userId: alice.id, role: 'OWNER' },
          { userId: bob.id, role: 'MEMBER' },
        ],
      },
    },
  });

  const general = await prisma.channel.create({
    data: { serverId: server.id, name: 'general', description: 'Public chat', isPublic: true },
  });

  await prisma.channel.create({
    data: {
      serverId: server.id,
      name: 'staff',
      description: 'Private channel, owner only',
      isPublic: false,
      members: { create: [{ userId: alice.id }] },
    },
  });

  await prisma.message.createMany({
    data: [
      { channelId: general.id, authorId: alice.id, content: 'Welcome to Echo!' },
      { channelId: general.id, authorId: bob.id, content: 'Hi Alice, the demo works.' },
      {
        channelId: general.id,
        authorId: alice.id,
        content: 'Sign in as bob in another browser to chat live.',
      },
    ],
  });

  console.log('seed: created users alice and bob, server "Echo Demo", channels general and staff');
}

main()
  .catch((err) => {
    console.error('seed: failed', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
