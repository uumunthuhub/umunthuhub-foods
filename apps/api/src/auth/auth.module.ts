import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { SupabaseModule } from '../common/supabase/supabase.module.js';
import { UsersModule } from '../users/users.module.js';
import { JwtGuard } from './guards/jwt.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [SupabaseModule, UsersModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Apply JwtGuard globally — all routes require auth unless @Public()
    { provide: APP_GUARD, useClass: JwtGuard },
    // Apply RolesGuard globally — enforces @Roles() restrictions
    { provide: APP_GUARD, useClass: RolesGuard },
    // Apply PermissionsGuard globally — enforces @RequirePermissions() restrictions
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}


