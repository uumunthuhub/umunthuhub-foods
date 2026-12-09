/**
 * User roles matching the Supabase `users.role` column values.
 */
export enum UserRole {
  Customer = 'customer',
  Vendor = 'vendor',
  Rider = 'rider',
  Admin = 'admin',
  Corporate = 'corporate',
}

/**
 * Shape of the authenticated user attached to every request after
 * the JwtGuard validates the Supabase Bearer token.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}
