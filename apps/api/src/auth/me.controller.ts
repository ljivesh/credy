import { Controller, Get } from '@nestjs/common';
import type { AuthUser } from './auth.js';
import { CurrentUser } from './decorators.js';

@Controller('me')
export class MeController {
  /** Who the API thinks is calling. Handy for checking the session works. */
  @Get()
  me(@CurrentUser() user: AuthUser) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role ?? 'user',
    };
  }
}
