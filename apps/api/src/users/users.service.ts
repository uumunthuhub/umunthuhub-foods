import {
  Injectable,
  Inject,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { UserRole } from '../auth/auth.types.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async findById(id: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }

    return this.mapToProfile(user);
  }

  async upsertFromAuth(supabaseUser: {
    id: string;
    email?: string;
  }): Promise<UserProfile> {
    const existing = await this.prisma.user.findUnique({
      where: { id: supabaseUser.id },
    });

    if (existing) {
      return this.mapToProfile(existing);
    }

    try {
      const user = await this.prisma.user.create({
        data: {
          id: supabaseUser.id,
          email: supabaseUser.email ?? '',
          role: UserRole.Customer,
        },
      });

      return this.mapToProfile(user);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to create user profile: ${(error as Error).message}`,
      );
    }
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<UserProfile> {
    try {
      const user = await this.prisma.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined && { fullName: dto.fullName }),
          ...(dto.phone !== undefined && { phone: dto.phone }),
          ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
        },
      });

      return this.mapToProfile(user);
    } catch (error) {
      throw new NotFoundException(`User ${id} not found or update failed`);
    }
  }

  private mapToProfile(user: {
    id: string;
    email: string;
    role: string;
    fullName: string | null;
    phone: string | null;
    avatarUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): UserProfile {
    return {
      id: user.id,
      email: user.email,
      role: (user.role as UserRole) ?? UserRole.Customer,
      fullName: user.fullName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
