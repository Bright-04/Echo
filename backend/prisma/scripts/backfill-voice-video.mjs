import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Backfilling voice/video flags based on existing channel type...');

  const voiceCount = await prisma.channel.updateMany({
    where: { type: 'voice' },
    data: { voiceEnabled: true },
  });

  const videoCount = await prisma.channel.updateMany({
    where: { type: 'video' },
    data: { voiceEnabled: true, videoEnabled: true },
  });

  console.log(`Updated ${voiceCount.count} voice channels -> voiceEnabled=true`);
  console.log(`Updated ${videoCount.count} video channels -> voiceEnabled=true, videoEnabled=true`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
