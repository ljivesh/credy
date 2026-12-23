import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthSession, AuthUser } from './auth.js';

/** A request after SessionGuard has run. */
export interface AuthedRequest extends Request {
  auth?: AuthSession;
}

export const IS_PUBLIC = 'isPublic';
export const ADMIN_ONLY = 'adminOnly';

/** Marks a route (or a whole controller) as open to signed-out callers. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Marks a route (or a whole controller) as for admins only. */
export const AdminOnly = () => SetMetadata(ADMIN_ONLY, true);

/** The signed-in user, as a handler parameter: `me(@CurrentUser() user)`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser | undefined =>
    context.switchToHttp().getRequest<AuthedRequest>().auth?.user
);
