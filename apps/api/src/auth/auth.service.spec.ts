import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { SupabaseService } from '../common/supabase/supabase.service.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { UsersService, UserProfile } from '../users/users.service.js';
import { UserRole } from './auth.types.js';

const sampleProfile: UserProfile = {
  id: 'user-1',
  email: 'customer@umunthuhub.com',
  role: UserRole.Customer,
  fullName: 'Chisomo Banda',
  phone: '+265991234567',
  avatarUrl: null,
  createdAt: '2026-11-26T00:00:00.000Z',
  updatedAt: '2026-11-26T00:00:00.000Z',
};

describe('AuthService', () => {
  let authApi: {
    signUp: ReturnType<typeof vi.fn>;
    signInWithPassword: ReturnType<typeof vi.fn>;
    refreshSession: ReturnType<typeof vi.fn>;
    resetPasswordForEmail: ReturnType<typeof vi.fn>;
    admin: { signOut: ReturnType<typeof vi.fn> };
  };
  let prisma: PrismaService;
  let usersService: UsersService;
  let service: AuthService;

  beforeEach(() => {
    authApi = {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      refreshSession: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      admin: { signOut: vi.fn().mockResolvedValue({ error: null }) },
    };
    const supabase = {
      getClient: () => ({ auth: authApi }),
    } as unknown as SupabaseService;

    prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({ status: 'active' }),
      },
    } as unknown as PrismaService;

    usersService = {
      upsertFromAuth: vi.fn().mockResolvedValue(sampleProfile),
      updateProfile: vi.fn().mockResolvedValue(sampleProfile),
      findById: vi.fn().mockResolvedValue(sampleProfile),
    } as unknown as UsersService;

    service = new AuthService(supabase, prisma, usersService);
  });

  it('registers a user and returns session + profile', async () => {
    authApi.signUp.mockResolvedValue({
      data: {
        user: { id: 'user-1', email: 'customer@umunthuhub.com' },
        session: {
          access_token: 'acc-1',
          refresh_token: 'ref-1',
          expires_in: 3600,
          expires_at: 999999,
        },
      },
      error: null,
    });

    const result = await service.register({
      email: 'customer@umunthuhub.com',
      password: 'Password123!',
      fullName: 'Chisomo Banda',
    });

    expect(result.user.id).toBe('user-1');
    expect(result.session?.accessToken).toBe('acc-1');
  });

  it('throws BadRequestException when registration fails', async () => {
    authApi.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Email already registered' },
    });

    await expect(
      service.register({
        email: 'customer@umunthuhub.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects login for suspended accounts', async () => {
    authApi.signInWithPassword.mockResolvedValue({
      data: {
        user: { id: 'user-1', email: 'customer@umunthuhub.com' },
        session: { access_token: 'acc', refresh_token: 'ref' },
      },
      error: null,
    });
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: 'suspended',
    });

    await expect(
      service.login({
        email: 'customer@umunthuhub.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws UnauthorizedException on invalid refresh token', async () => {
    authApi.refreshSession.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid refresh token' },
    });

    await expect(
      service.refresh({ refreshToken: 'bad-token' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('sends password reset email', async () => {
    authApi.resetPasswordForEmail.mockResolvedValue({ error: null });

    const res = await service.requestPasswordReset({
      email: 'customer@umunthuhub.com',
    });
    expect(res.message).toContain('password reset link');
  });
});

