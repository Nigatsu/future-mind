import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { PUBLIC_ROUTE_KEY } from './public.decorator';
import { ContextLogger } from '../logging/context-logger';

@Injectable()
export class BearerAuthGuard implements CanActivate {
  private readonly logger = new ContextLogger(BearerAuthGuard.name);

  constructor(
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request>();
    const header = req.headers['authorization'];
    if (!header || Array.isArray(header)) {
      this.logger.warn('auth reject: missing bearer token');
      throw new UnauthorizedException('Missing bearer token');
    }

    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      this.logger.warn('auth reject: invalid scheme');
      throw new UnauthorizedException('Invalid authorization scheme');
    }

    const expected = this.config.get<string>('API_TOKEN');
    if (!expected || !safeEqual(token, expected)) {
      this.logger.warn('auth reject: invalid token');
      throw new UnauthorizedException('Invalid token');
    }
    return true;
  }
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
