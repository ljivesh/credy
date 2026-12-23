import { z } from 'zod';

/**
 * Every account is a normal user. An admin is the same account with access
 * to the admin pages (lender management, AI settings) on top.
 */
export const userRoleSchema = z.enum(['user', 'admin']);

export type UserRole = z.infer<typeof userRoleSchema>;

/** True when the user (from a session or a database row) is an admin. */
export function isAdmin(user: { role?: string | null } | null | undefined) {
  return user?.role === 'admin';
}
