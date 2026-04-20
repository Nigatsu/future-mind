import { MiddlewareConsumer, Module, NestModule, OnModuleInit } from '@nestjs/common';
import * as path from 'node:path';
import * as fs from 'node:fs';
import express from 'express';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './common/auth/auth.module';
import { LoggingModule } from './common/logging/logging.module';
import { ImagesModule } from './images/images.module';

function resolveStorageDir(): string {
  const dir = path.resolve(process.env.STORAGE_DIR ?? './storage/images');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

@Module({
  imports: [AppConfigModule, LoggingModule, DatabaseModule, AuthModule, ImagesModule],
})
export class AppModule implements NestModule, OnModuleInit {
  onModuleInit(): void {
    resolveStorageDir();
  }

  configure(consumer: MiddlewareConsumer): void {
    const dir = resolveStorageDir();
    consumer
      .apply(express.static(dir, { index: false, maxAge: '1h', fallthrough: true }))
      .forRoutes('/static/images');
  }
}
