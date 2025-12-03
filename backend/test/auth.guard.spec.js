'use strict';
var __createBinding =
  (this && this.__createBinding) ||
  (Object.create
    ? function (o, m, k, k2) {
        if (k2 === undefined) k2 = k;
        var desc = Object.getOwnPropertyDescriptor(m, k);
        if (!desc || ('get' in desc ? !m.__esModule : desc.writable || desc.configurable)) {
          desc = {
            enumerable: true,
            get: function () {
              return m[k];
            },
          };
        }
        Object.defineProperty(o, k2, desc);
      }
    : function (o, m, k, k2) {
        if (k2 === undefined) k2 = k;
        o[k2] = m[k];
      });
var __setModuleDefault =
  (this && this.__setModuleDefault) ||
  (Object.create
    ? function (o, v) {
        Object.defineProperty(o, 'default', { enumerable: true, value: v });
      }
    : function (o, v) {
        o['default'] = v;
      });
var __importStar =
  (this && this.__importStar) ||
  function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null)
      for (var k in mod)
        if (k !== 'default' && Object.prototype.hasOwnProperty.call(mod, k))
          __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
  };
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const testing_1 = require('@nestjs/testing');
const supertest_1 = __importDefault(require('supertest'));
const app_module_1 = require('../src/app.module');
const jwt = __importStar(require('jsonwebtoken'));
describe('JwtAuthGuard (e2e)', () => {
  let app;
  beforeAll(async () => {
    process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret';
    const moduleFixture = await testing_1.Test.createTestingModule({
      imports: [app_module_1.AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    if (app) await app.close();
  });
  it('/health (GET) should return 200', async () => {
    await (0, supertest_1.default)(app.getHttpServer()).get('/health').expect(200);
  });
  it('/api/protected should 401 without token', async () => {
    await (0, supertest_1.default)(app.getHttpServer()).get('/api/protected').expect(401);
  });
  it('/api/protected should return user payload with valid token', async () => {
    const token = jwt.sign({ user: { email: 'test@example.com' } }, process.env.NEXTAUTH_SECRET, {
      expiresIn: '1h',
    });
    const res = await (0, supertest_1.default)(app.getHttpServer())
      .get('/api/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body).toBeDefined();
    expect(res.body.ok).toBe(true);
    expect(res.body.user).toBeDefined();
  });
});
//# sourceMappingURL=auth.guard.spec.js.map
