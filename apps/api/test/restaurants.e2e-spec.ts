import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

describe('Restaurants E2E', () => {
  let app: INestApplication;
  let supabase: SupabaseClient;
  let authToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    const configService = app.get<ConfigService>(ConfigService);
    const supabaseUrl = configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseKey = configService.getOrThrow<string>('SUPABASE_SERVICE_ROLE_KEY');
    supabase = createClient(supabaseUrl, supabaseKey);

    // Create a test user and get auth token
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: 'test-admin@example.com',
      password: 'test123456',
    });

    if (authError) {
      // User might already exist, try signing in
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: 'test-admin@example.com',
        password: 'test123456',
      });

      if (signInError) {
        throw new Error(`Failed to get auth token: ${signInError.message}`);
      }

      if (!signInData.session) {
        throw new Error('Failed to get session after sign in');
      }

      authToken = signInData.session.access_token;
    } else {
      if (!authData.session) {
        throw new Error('Failed to get session after sign up');
      }

      authToken = authData.session.access_token;
    }

    // Set user role to admin in users table
    if (authData?.user) {
      await supabase.from('users').upsert({
        id: authData.user.id,
        email: authData.user.email,
        role: 'admin',
      });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/v1/restaurants', () => {
    it('should return an array of restaurants (public)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/restaurants')
        .expect(200);

      expect(response.body).toEqual([]);
    });
  });

  describe('GET /api/v1/restaurants/:id', () => {
    it('should return 404 for non-existent restaurant (public)', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/restaurants/non-existent-id')
        .expect(404);
    });
  });

  describe('POST /api/v1/restaurants', () => {
    it('should create a restaurant (admin only)', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/restaurants')
        .set('authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Restaurant',
          description: 'A test restaurant',
          address: '123 Test St',
        })
        .expect(201);

      expect(response.body.name).toBe('Test Restaurant');
      expect(response.body.description).toBe('A test restaurant');
    });

    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/restaurants')
        .send({
          name: 'Test Restaurant',
        })
        .expect(401);
    });

    it('should return 400 with invalid data', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/restaurants')
        .set('authorization', `Bearer ${authToken}`)
        .send({
          description: 'Missing required name field',
        })
        .expect(400);
    });
  });

  describe('PATCH /api/v1/restaurants/:id', () => {
    let restaurantId: string;

    beforeAll(async () => {
      // Create a restaurant to update
      const { data } = await supabase
        .from('restaurants')
        .insert({
          name: 'Restaurant to Update',
          description: 'Original description',
        })
        .select()
        .single();

      restaurantId = data.id;
    });

    it('should update a restaurant (admin)', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/api/v1/restaurants/${restaurantId}`)
        .set('authorization', `Bearer ${authToken}`)
        .send({
          name: 'Updated Restaurant Name',
        })
        .expect(200);

      expect(response.body.name).toBe('Updated Restaurant Name');
    });

    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/restaurants/${restaurantId}`)
        .send({
          name: 'Unauthorized Update',
        })
        .expect(401);
    });
  });

  describe('DELETE /api/v1/restaurants/:id', () => {
    let restaurantId: string;

    beforeAll(async () => {
      // Create a restaurant to delete
      const { data } = await supabase
        .from('restaurants')
        .insert({
          name: 'Restaurant to Delete',
        })
        .select()
        .single();

      restaurantId = data.id;
    });

    it('should delete a restaurant (admin only)', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/restaurants/${restaurantId}`)
        .set('authorization', `Bearer ${authToken}`)
        .expect(200);
    });

    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/restaurants/${restaurantId}`)
        .expect(401);
    });
  });
});
