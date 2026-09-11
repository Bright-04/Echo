import { Test, TestingModule } from '@nestjs/testing';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { UsersService } from '../src/users/users.service';

describe('UsersService (integration)', () => {
  let module: TestingModule;
  let usersService: UsersService;

  beforeAll(async () => {
    // Test environment defaults are set directly in jest.setup.ts

    module = await Test.createTestingModule({
      imports: [PrismaModule],
      providers: [UsersService],
    }).compile();

    usersService = module.get<UsersService>(UsersService);
    // Database schema already exists, no need to create tables
  });

  afterAll(async () => {
    if (module) {
      const prisma = module.get<PrismaService>(PrismaService);
      if (prisma) {
        // Clean up test data
        try {
          await prisma.$executeRawUnsafe(`TRUNCATE TABLE "User" CASCADE;`);
        } catch (e) {
          // Ignore errors during cleanup
        }
        await prisma.$disconnect();
      }
    }
  });

  it('creates and reads a user', async () => {
    const email = `test+${Date.now()}@example.com`;
    const created = await usersService.create({ email, name: 'Test User' });
    expect(created).toBeDefined();
    expect(created.email).toBe(email);

    const found = await usersService.findByEmail(email);
    expect(found).toBeDefined();
    expect(found?.email).toBe(email);
  });
});
