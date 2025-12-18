import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkChannels() {
  try {
    const channels = await prisma.channel.findMany({
      select: {
        id: true,
        name: true,
        isPublic: true,
        serverId: true,
      },
    });

    console.log('\n=== All Channels ===');
    channels.forEach((ch) => {
      console.log(`${ch.name} (${ch.id})`);
      console.log(`  Server: ${ch.serverId}`);
      console.log(
        `  Public: ${ch.isPublic === true ? 'YES' : ch.isPublic === false ? 'NO (Private)' : 'undefined'}`,
      );
      console.log('');
    });

    console.log(`Total: ${channels.length} channels`);
    console.log(`Private: ${channels.filter((ch) => ch.isPublic === false).length} channels`);
    console.log(`Public: ${channels.filter((ch) => ch.isPublic === true).length} channels`);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkChannels();
