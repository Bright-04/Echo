/**
 * Script to create admin user with username/password authentication
 * Run with: node scripts/create-admin.mjs
 */

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin';
  const email = process.env.ADMIN_EMAIL || 'admin@echo.local';

  console.log('Creating admin user...');
  console.log(`Username: ${username}`);
  console.log(`Email: ${email}`);

  // Hash the password
  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const admin = await prisma.user.upsert({
      where: { email },
      update: {
        username,
        password: hashedPassword,
        isAdmin: true,
        name: 'System Administrator',
      },
      create: {
        email,
        username,
        password: hashedPassword,
        isAdmin: true,
        name: 'System Administrator',
      },
    });

    console.log('✅ Admin user created/updated successfully:');
    console.log(`   ID: ${admin.id}`);
    console.log(`   Username: ${admin.username}`);
    console.log(`   Email: ${admin.email}`);
    console.log(`   Is Admin: ${admin.isAdmin}`);
  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    process.exit(1);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
