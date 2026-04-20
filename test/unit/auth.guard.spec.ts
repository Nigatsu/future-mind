import { describe, it, expect, vi } from 'vitest';
import { UnauthorizedException, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { BearerAuthGuard } from '../../src/common/auth/auth.guard';

function ctx(authHeader?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers: authHeader ? { authorization: authHeader } : {} }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

function build(token = 'secret-token-123', isPublic = false): BearerAuthGuard {
  const config = {
    get: vi.fn().mockReturnValue(token),
  } as unknown as ConfigService;
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(isPublic),
  } as unknown as Reflector;
  return new BearerAuthGuard(config, reflector);
}

describe('BearerAuthGuard', () => {
  it('allows public routes', () => {
    const guard = build('secret-token-123', true);
    expect(guard.canActivate(ctx())).toBe(true);
  });

  it('rejects missing header', () => {
    const guard = build();
    expect(() => guard.canActivate(ctx())).toThrow(UnauthorizedException);
  });

  it('rejects bad scheme', () => {
    const guard = build();
    expect(() => guard.canActivate(ctx('Basic abc'))).toThrow(UnauthorizedException);
  });

  it('rejects wrong token', () => {
    const guard = build();
    expect(() => guard.canActivate(ctx('Bearer wrong-value-000'))).toThrow(UnauthorizedException);
  });

  it('accepts correct token', () => {
    const guard = build();
    expect(guard.canActivate(ctx('Bearer secret-token-123'))).toBe(true);
  });

  it('rejects when lengths differ', () => {
    const guard = build('abc');
    expect(() => guard.canActivate(ctx('Bearer abcd'))).toThrow(UnauthorizedException);
  });
});
