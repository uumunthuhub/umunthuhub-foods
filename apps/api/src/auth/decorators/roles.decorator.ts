import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../auth.types.js';

export const ROLES_KEY = 'roles';

/**
 * Restrict a route to one or more roles.
 *
 * @example
 * @Roles(UserRole.Admin, UserRole.Vendor)
 * @Patch(':id')
 * update() { ... }
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
