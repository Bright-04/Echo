import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function createPrivateChannel() {
  try {
    // Get the first server
    const server = await prisma.server.findFirst();
    if (!server) {
      console.log('No server found. Please create a server first.');
      return;
    }

    console.log(`Found server: ${server.name} (${server.id})`);

    // Create a private channel
    const channel = await prisma.channel.create({
      data: {
        name: 'private-test',
        serverId: server.id,
        type: 'text',
        isPublic: false,
      },
    });

    console.log('\n✅ Created private channel:');
    console.log(`  Name: ${channel.name}`);
    console.log(`  ID: ${channel.id}`);
    console.log(`  Public: ${channel.isPublic}`);
    console.log(`  Server: ${channel.serverId}`);

    // Add the current user (admin) as a member
    const admin = await prisma.user.findFirst({
      where: { email: 'admin@echo.local' },
    });

    if (admin) {
      await prisma.channelMember.create({
        data: {
          userId: admin.id,
          channelId: channel.id,
        },
      });
      console.log(`\n✅ Added admin (${admin.email}) as channel member`);
    }

    console.log(
      '\nNow refresh your browser and navigate to this private channel to see the invite buttons!',
    );
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createPrivateChannel();
