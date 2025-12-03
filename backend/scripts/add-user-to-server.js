/**
 * Script to add current user to server as OWNER
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function addUserToServer() {
  const userId = 'cmipt7l8r0000ec5aeyselzr3';
  const serverId = 'cmippyaxc00a7choynuly4blo';

  // Check if already a member
  const existing = await prisma.serverMember.findUnique({
    where: {
      userId_serverId: { userId, serverId },
    },
  });

  if (existing) {
    console.log('User is already a member with role:', existing.role);
    return;
  }

  // Add as OWNER
  const member = await prisma.serverMember.create({
    data: {
      userId,
      serverId,
      role: 'OWNER',
    },
  });

  console.log('✅ User added to server as OWNER:', member);
}

addUserToServer()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
