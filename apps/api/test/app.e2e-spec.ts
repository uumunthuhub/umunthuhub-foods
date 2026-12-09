import { Test, TestingModule } from '@nestjs/testing';
import { Controller, Get, INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

/** Minimal protected endpoint used only in E2E tests */
@Controller('__test__')
class TestController {
  @Get('protected')
  protectedRoute(): string {
    return 'ok';
  }
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestController],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/v1/health (public) → 200 without token', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body).toMatchObject({ status: 'ok' });
  });

  it('protected route without token → 401', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/__test__/protected')
      .expect(401);
  });

  it('protected route with invalid Supabase token → 401', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/__test__/protected')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });
});
