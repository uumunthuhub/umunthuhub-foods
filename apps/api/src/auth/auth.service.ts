import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { SupabaseService } from '../common/supabase/supabase.service.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { UsersService, UserProfile } from '../users/users.service.js';
import { AuditService } from '../audit/audit.service.js';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
} from './dto/auth.dto.js';

export interface AuthSessionResponse {
  user: UserProfile;
  session: {
    accessToken: string;
    refreshToken: string;
    expiresIn?: number;
    expiresAt?: number;
  } | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthSessionResponse> {
    const { data, error } = await this.supabase.getClient().auth.signUp({
      email: dto.email,
      password: dto.password,
      options: {
        data: {
          full_name: dto.fullName,
          phone: dto.phone,
        },
      },
    });

    if (error || !data.user) {
      throw new BadRequestException(error?.message ?? 'Registration failed');
    }

    const user = await this.usersService.upsertFromAuth({
      id: data.user.id,
      email: data.user.email,
    });

    if (dto.fullName !== undefined || dto.phone !== undefined) {
      await this.usersService.updateProfile(user.id, {
        fullName: dto.fullName,
        phone: dto.phone,
      });
    }

    const profile = await this.usersService.findById(user.id);

    await this.auditService?.log({
      actorId: user.id,
      action: 'auth.register',
      entityType: 'user',
      entityId: user.id,
      metadata: { email: profile.email },
    });

    return {
      user: profile,
      session: data.session
        ? {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresIn: data.session.expires_in,
            expiresAt: data.session.expires_at,
          }
        : null,
    };
  }

  async login(dto: LoginDto): Promise<AuthSessionResponse> {
    const { data, error } = await this.supabase
      .getClient()
      .auth.signInWithPassword({
        email: dto.email,
        password: dto.password,
      });

    if (error || !data.user || !data.session) {
      throw new UnauthorizedException(error?.message ?? 'Invalid credentials');
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: data.user.id },
      select: { status: true },
    });

    if (dbUser?.status === 'suspended') {
      throw new ForbiddenException('Account is suspended');
    }

    const profile = await this.usersService.upsertFromAuth({
      id: data.user.id,
      email: data.user.email,
    });

    await this.auditService?.log({
      actorId: profile.id,
      action: 'auth.login',
      entityType: 'user',
      entityId: profile.id,
      metadata: { email: profile.email },
    });

    return {
      user: profile,
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresIn: data.session.expires_in,
        expiresAt: data.session.expires_at,
      },
    };
  }

  async refresh(dto: RefreshTokenDto): Promise<AuthSessionResponse> {
    const { data, error } = await this.supabase
      .getClient()
      .auth.refreshSession({ refresh_token: dto.refreshToken });

    if (error || !data.user || !data.session) {
      throw new UnauthorizedException(
        error?.message ?? 'Invalid or expired refresh token',
      );
    }

    const profile = await this.usersService.upsertFromAuth({
      id: data.user.id,
      email: data.user.email,
    });

    await this.auditService?.log({
      actorId: profile.id,
      action: 'auth.refresh',
      entityType: 'user',
      entityId: profile.id,
      metadata: { email: profile.email },
    });

    return {
      user: profile,
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresIn: data.session.expires_in,
        expiresAt: data.session.expires_at,
      },
    };
  }

  async requestPasswordReset(
    dto: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    const { error } = await this.supabase
      .getClient()
      .auth.resetPasswordForEmail(
        dto.email,
        dto.redirectTo ? { redirectTo: dto.redirectTo } : undefined,
      );

    if (error) {
      throw new BadRequestException(error.message);
    }

    return {
      message: 'If the account exists, a password reset link has been sent.',
    };
  }

  async logout(accessToken: string): Promise<{ message: string }> {
    if (accessToken) {
      await this.supabase.getClient().auth.admin.signOut(accessToken);
    }
    return { message: 'Signed out successfully' };
  }

  async getSessionProfile(userId: string): Promise<UserProfile> {
    return this.usersService.findById(userId);
  }
}

