'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const testing_1 = require('@nestjs/testing');
const prisma_module_1 = require('../src/prisma/prisma.module');
const prisma_service_1 = require('../src/prisma/prisma.service');
describe('PrismaModule', () => {
  let module;
  beforeAll(async () => {
    module = await testing_1.Test.createTestingModule({
      imports: [prisma_module_1.PrismaModule],
    }).compile();
  });
  it('provides PrismaService', () => {
    const service = module.get(prisma_service_1.PrismaService);
    expect(service).toBeDefined();
  });
});
//# sourceMappingURL=prisma.module.spec.js.map
