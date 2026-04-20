import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { RequestIdMiddleware } from './request-id.middleware';
import { RequestLoggerInterceptor } from './request-logger.interceptor';

@Module({
  providers: [{ provide: APP_INTERCEPTOR, useClass: RequestLoggerInterceptor }],
})
export class LoggingModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
