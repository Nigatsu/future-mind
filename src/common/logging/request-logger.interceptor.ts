import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { ContextLogger } from './context-logger';

@Injectable()
export class RequestLoggerInterceptor implements NestInterceptor {
  private readonly logger = new ContextLogger('Http');

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const req = ctx.switchToHttp().getRequest<Request>();
    const res = ctx.switchToHttp().getResponse<Response>();
    const start = process.hrtime.bigint();
    const method = req.method;
    const path = req.originalUrl || req.url;

    this.logger.log(`--> ${method} ${path}`);

    return next.handle().pipe(
      tap({
        next: () => this.done(method, path, res.statusCode, start),
        error: (err: { status?: number }) => this.done(method, path, err?.status ?? 500, start),
      }),
    );
  }

  private done(method: string, path: string, status: number, start: bigint): void {
    const ms = Number(process.hrtime.bigint() - start) / 1_000_000;
    const line = `<-- ${method} ${path} ${status} ${ms.toFixed(1)}ms`;
    if (status >= 500) this.logger.error(line);
    else if (status >= 400) this.logger.warn(line);
    else this.logger.log(line);
  }
}
