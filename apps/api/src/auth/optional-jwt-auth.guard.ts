import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';

// Public marketplace reads (browse, listing detail, owner profile, reviews). A request with
// no Authorization header is a guest: req.user stays undefined and the service returns the
// public shape. A request that DOES carry a token is validated exactly like JwtAuthGuard —
// an expired/invalid/banned token still gets a 401, so the web BFF's refresh-and-retry
// keeps working and a signed-in viewer is never silently downgraded to a guest.
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    if (!req.headers.authorization) return true;
    return super.canActivate(context);
  }

  handleRequest<TUser>(err: unknown, user: TUser | false): TUser {
    if (err || !user) throw err instanceof Error ? err : new UnauthorizedException();
    return user;
  }
}
