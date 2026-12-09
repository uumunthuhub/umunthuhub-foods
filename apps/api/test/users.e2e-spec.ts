import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { SupabaseService } from './../src/common/supabase/supabase.service.js';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UserRole } from '../src/auth/auth.types.js';

describe('Users Module (e2e)', () => {
  let app: INestApplication<App>;

  const mockDbUser = {
    id: 'user-uuid-123',
    email: 'john@example.com',
    role: UserRole.Customer,
    full_name: 'John Doe',
    phone: '+1234567890',
    avatar_url: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  beforeEach(async () => {
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

    const mockSupabaseClient = {
      auth: {
        getUser: vi.fn().mockImplementation(async (token: string) => {
          if (token === 'valid-user-token') {
            return {
              data: {
                user: {
                  id: mockDbUser.id,
                  email: mockDbUser.email,
                },
              },
              error: null,
            };
          }
          return { data: { user: null }, error: { message: 'Invalid token' } };
        }),
      },
      from: vi.fn().mockImplementation((table: string) => {
        if (table === 'users') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: mockDbUser, error: null }),
              }),
            }),
            upsert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: mockDbUser, error: null }),
              }),
            }),
            update: vi.fn().mockImplementation((updateData: Record<string, any>) => ({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { ...mockDbUser, ...updateData },
                    error: null,
                  }),
                }),
              }),
            })),
          };
        }
        return {};
      }),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SupabaseService)
      .useValue({
        getClient: () => mockSupabaseClient,
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/v1/users/me without token → 401 Unauthorized', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .expect(401);
  });

  it('GET /api/v1/users/me with valid token → 200 OK with profile', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', 'Bearer valid-user-token')
      .expect(200);

    expect(res.body).toMatchObject({
      id: mockDbUser.id,
      email: mockDbUser.email,
      role: UserRole.Customer,
      fullName: 'John Doe',
      phone: '+1234567890',
    });
  });

  it('PATCH /api/v1/users/me updates profile fields', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', 'Bearer valid-user-token')
      .send({
        fullName: 'Jane Doe',
        phone: '+9876543210',
      })
      .expect(200);

    expect(res.body).toMatchObject({
      id: mockDbUser.id,
      fullName: 'Jane Doe',
      phone: '+9876543210',
    });
  });
});
