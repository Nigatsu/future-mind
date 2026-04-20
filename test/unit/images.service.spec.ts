import { describe, it, expect, vi, Mock } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ImagesService } from '../../src/images/images.service';
import { ImagesRepository } from '../../src/images/images.repository';
import { StorageService } from '../../src/images/storage.service';
import { ImageProcessor } from '../../src/images/image-processor';
import { ImageRow } from '../../src/images/image.entity';

interface Overrides {
  inspect?: Mock;
  process?: Mock;
  insert?: Mock;
  findById?: Mock;
  list?: Mock;
  write?: Mock;
  del?: Mock;
}

function buildService(overrides: Overrides = {}) {
  const repo = {
    insert: overrides.insert ?? vi.fn().mockResolvedValue(undefined),
    findById: overrides.findById ?? vi.fn(),
    list: overrides.list ?? vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  };
  const storage = {
    write: overrides.write ?? vi.fn().mockResolvedValue(undefined),
    delete: overrides.del ?? vi.fn().mockResolvedValue(undefined),
    getDir: () => '/tmp',
  };
  const processor = {
    inspect:
      overrides.inspect ??
      vi.fn().mockResolvedValue({ format: 'png', width: 100, height: 100, mime: 'image/png' }),
    process:
      overrides.process ??
      vi.fn().mockResolvedValue({
        buffer: Buffer.from('x'),
        format: 'png',
        mime: 'image/png',
        width: 50,
        height: 50,
        resized: true,
      }),
  };
  const config = {
    get: vi.fn().mockReturnValue('http://example.test'),
  } as unknown as ConfigService;
  const svc = new ImagesService(
    repo as unknown as ImagesRepository,
    storage as unknown as StorageService,
    processor as unknown as ImageProcessor,
    config,
  );
  return { svc, repo, storage, processor };
}

describe('ImagesService', () => {
  it('upload: writes both files, inserts row, returns dto', async () => {
    const { svc, repo, storage } = buildService();
    const res = await svc.upload({
      title: 'cat',
      width: 50,
      height: 50,
      file: {
        buffer: Buffer.from('bin'),
        mimetype: 'image/png',
        size: 3,
        originalname: 'cat.png',
      },
    });
    expect(storage.write).toHaveBeenCalledTimes(2);
    expect(repo.insert).toHaveBeenCalledTimes(1);
    expect(res.title).toBe('cat');
    expect(res.url).toMatch(/^http:\/\/example\.test\/static\/images\/.+\.png$/);
    expect(res.width).toBe(50);
    expect(res.height).toBe(50);
  });

  it('upload: rolls back files when DB insert fails', async () => {
    const { svc, storage } = buildService({ insert: vi.fn().mockRejectedValue(new Error('db')) });
    await expect(
      svc.upload({
        title: 'cat',
        file: { buffer: Buffer.from('bin'), mimetype: 'image/png', size: 3, originalname: 'c.png' },
      }),
    ).rejects.toThrow('db');
    expect(storage.delete).toHaveBeenCalledTimes(2);
  });

  it('findOne: throws NotFound', async () => {
    const { svc } = buildService({ findById: vi.fn().mockResolvedValue(undefined) });
    await expect(svc.findOne('00000000-0000-0000-0000-000000000000')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('findOne: returns dto', async () => {
    const row: ImageRow = {
      id: '00000000-0000-0000-0000-000000000000',
      title: 't',
      filename: 'a.png',
      original_filename: 'a-orig.png',
      mime_type: 'image/png',
      width: 10,
      height: 10,
      size_bytes: 1,
      created_at: new Date().toISOString(),
    };
    const { svc } = buildService({ findById: vi.fn().mockResolvedValue(row) });
    const dto = await svc.findOne(row.id);
    expect(dto.url).toBe('http://example.test/static/images/a.png');
  });

  it('list: maps rows to dto + preserves pagination', async () => {
    const row: ImageRow = {
      id: '00000000-0000-0000-0000-000000000001',
      title: 'z',
      filename: 'z.png',
      original_filename: 'z-orig.png',
      mime_type: 'image/png',
      width: 1,
      height: 1,
      size_bytes: 1,
      created_at: new Date().toISOString(),
    };
    const { svc } = buildService({ list: vi.fn().mockResolvedValue({ rows: [row], total: 1 }) });
    const r = await svc.list({ page: 2, limit: 5 });
    expect(r.total).toBe(1);
    expect(r.page).toBe(2);
    expect(r.limit).toBe(5);
    expect(r.data[0].id).toBe(row.id);
  });
});
