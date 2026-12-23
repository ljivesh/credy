import { isAdmin } from '@credy/schemas';
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
// Reflector must be a real import, not `import type`: NestJS injects it.
import { Reflector } from '@nestjs/core';
import { fromNodeHeaders } from 'better-auth/node';
import { AUTH, type Auth } from './auth.js';
import { ADMIN_ONLY, type AuthedRequest, IS_PUBLIC } from './decorators.js';

/**
 * Runs before every route. A request needs a valid better-auth session
 * cookie unless the route is marked @Public(); routes marked @AdminOnly()
 * also need the admin role.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    private readonly reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // A decorator on the handler wins over one on the controller class.
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    // better-auth checks the cookie's signature and the session's expiry.
    const session = await this.auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
      // Read only: refreshing the session is the web app's job, since only
      // it can send the renewed cookie back to the browser.
      query: { disableRefresh: true },
    });
    if (!session) throw new UnauthorizedException('Sign in to continue');

    if (
      this.reflector.getAllAndOverride<boolean>(ADMIN_ONLY, targets) &&
      !isAdmin(session.user)
    ) {
      throw new ForbiddenException('Admins only');
    }

    // Handlers read this through @CurrentUser().
    request.auth = session;
    return true;
  }
}
