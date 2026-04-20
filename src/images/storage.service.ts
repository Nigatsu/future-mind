import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

@Injectable()
export class StorageService implements OnModuleInit {
  private dir!: string;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    this.dir = path.resolve(this.config.get<string>('STORAGE_DIR') ?? './storage/images');
    await fs.mkdir(this.dir, { recursive: true });
  }

  getDir(): string {
    return this.dir;
  }

  async write(filename: string, data: Buffer): Promise<void> {
    this.assertSafeFilename(filename);
    const target = path.join(this.dir, filename);
    const tmp = `${target}.tmp-${process.pid}-${Date.now()}`;
    await fs.writeFile(tmp, data, { flag: 'wx' });
    await fs.rename(tmp, target);
  }

  async delete(filename: string): Promise<void> {
    this.assertSafeFilename(filename);
    await fs.unlink(path.join(this.dir, filename)).catch(() => undefined);
  }

  private assertSafeFilename(filename: string): void {
    if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
      throw new Error(`Unsafe filename: ${filename}`);
    }
  }
}
