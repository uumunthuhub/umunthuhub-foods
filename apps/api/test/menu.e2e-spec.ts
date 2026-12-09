import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

describe('Menu E2E', () => {
  let app: INestApplication;
  let supabase: SupabaseClient;
  let authToken: string | undefined = undefined;
  let restaurantId: string;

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

    // Create a test restaurant
    const { data: restaurant } = await supabase
      .from('restaurants')
      .insert({
        name: 'Test Restaurant for Menu',
        description: 'Restaurant for menu testing',
      })
      .select()
      .single();

    if (!restaurant) {
      throw new Error('Failed to create test restaurant');
    }

    restaurantId = restaurant.id;
  });

  afterAll(async () => {
    // Cleanup
    await supabase.from('menu_items').delete().eq('restaurant_id', restaurantId);
    await supabase.from('menu_categories').delete().eq('restaurant_id', restaurantId);
    await supabase.from('restaurants').delete().eq('id', restaurantId);
    await app.close();
  });

  describe('GET /api/v1/restaurants/:restaurantId/menu', () => {
    it('should return empty menu for restaurant (public)', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/restaurants/${restaurantId}/menu`)
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('should return 404 for non-existent restaurant', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/restaurants/non-existent-id/menu')
        .expect(404);
    });
  });

  describe('POST /api/v1/restaurants/:restaurantId/menu/categories', () => {
    let categoryId: string | undefined;

    it.skip('should create a menu category (Vendor/Admin)', async () => {
      // Skipped - requires valid auth token
      const response = await request(app.getHttpServer())
        .post(`/api/v1/restaurants/${restaurantId}/menu/categories`)
        .set('authorization', `Bearer ${authToken}`)
        .send({
          restaurantId,
          name: 'Burgers',
          sortOrder: 0,
        })
        .expect(201);

      expect(response.body.name).toBe('Burgers');
      categoryId = response.body.id;
    });

    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/restaurants/${restaurantId}/menu/categories`)
        .send({
          restaurantId,
          name: 'Burgers',
        })
        .expect(401);
    });
  });

  describe('POST /api/v1/restaurants/:restaurantId/menu/items', () => {
    let categoryId: string | undefined;

    beforeAll(async () => {
      // Create a category for items
      const { data } = await supabase
        .from('menu_categories')
        .insert({
          restaurant_id: restaurantId,
          name: 'Test Category',
          sort_order: 0,
        })
        .select()
        .single();

      if (!data) {
        throw new Error('Failed to create test category');
      }

      categoryId = data.id;
    });

    it.skip('should create a menu item (Vendor/Admin)', async () => {
      // Skipped - requires valid auth token
      const response = await request(app.getHttpServer())
        .post(`/api/v1/restaurants/${restaurantId}/menu/items`)
        .set('authorization', `Bearer ${authToken}`)
        .send({
          categoryId,
          restaurantId,
          name: 'Cheeseburger',
          description: 'Juicy burger',
          price: 12.99,
          isAvailable: true,
          customizations: [],
        })
        .expect(201);

      expect(response.body.name).toBe('Cheeseburger');
    });

    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/restaurants/${restaurantId}/menu/items`)
        .send({
          categoryId,
          restaurantId,
          name: 'Cheeseburger',
          price: 12.99,
        })
        .expect(401);
    });
  });

  describe('PATCH /api/v1/menu/categories/:id', () => {
    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/menu/categories/some-id')
        .send({ name: 'Updated' })
        .expect(401);
    });
  });

  describe('PATCH /api/v1/menu/items/:id', () => {
    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/menu/items/some-id')
        .send({ name: 'Updated' })
        .expect(401);
    });
  });

  describe('DELETE /api/v1/menu/categories/:id', () => {
    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .delete('/api/v1/menu/categories/some-id')
        .expect(401);
    });
  });

  describe('DELETE /api/v1/menu/items/:id', () => {
    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .delete('/api/v1/menu/items/some-id')
        .expect(401);
    });
  });
});
