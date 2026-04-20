import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ZodValidationPipe } from 'nestjs-zod';
import * as fs from 'node:fs/promises';
import { AppModule } from '../../src/app.module';
import { ZodExceptionFilter } from '../../src/common/zod/zod-exception.filter';

export interface E2EContext {
  app: INestApplication;
  tmpDir: string;
  token: string;
  baseUrl: string;
  storageDir: string;
  dbFile: string;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var: ${name}`);
  return value;
}

export async function bootstrapE2E(): Promise<E2EContext> {
  const tmpDir = requireEnv('FM_E2E_TMP_DIR');
  const storageDir = requireEnv('STORAGE_DIR');
  const dbFile = requireEnv('DB_FILE');
  const token = requireEnv('API_TOKEN');
  const baseUrl = requireEnv('APP_BASE_URL');

  const moduleRef: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalFilters(new ZodExceptionFilter());
  app.useGlobalPipes(new ZodValidationPipe());
  await app.init();

  return { app, tmpDir, token, baseUrl, storageDir, dbFile };
}

export async function teardownE2E(ctx: E2EContext): Promise<void> {
  await ctx.app.close();
  await fs.rm(ctx.tmpDir, { recursive: true, force: true });
}
