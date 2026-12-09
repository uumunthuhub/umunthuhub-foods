import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { SupabaseService } from '../../../src/common/supabase/supabase.service.js';
import { describe, it, expect, beforeEach } from 'vitest';

describe('SupabaseService', () => {
  let service: SupabaseService;

  beforeEach(async () => {
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      providers: [SupabaseService],
    }).compile();

    service = module.get(SupabaseService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should expose a Supabase client', () => {
    const client = service.getClient();
    expect(client).toBeDefined();
    expect(typeof client.from).toBe('function');
  });
});
