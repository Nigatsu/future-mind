import { describe, it, expect } from 'vitest';
import { UploadImageSchema } from '../../src/images/dto/upload-image.dto';
import { ListImagesSchema } from '../../src/images/dto/list-images.dto';

describe('UploadImageSchema', () => {
  it('accepts title only (no dims)', () => {
    const r = UploadImageSchema.parse({ title: 'hi' });
    expect(r.title).toBe('hi');
    expect(r.width).toBeUndefined();
  });

  it('accepts title + dims', () => {
    const r = UploadImageSchema.parse({ title: 'hi', width: '200', height: '100' });
    expect(r.width).toBe(200);
    expect(r.height).toBe(100);
  });

  it('rejects empty title', () => {
    expect(() => UploadImageSchema.parse({ title: '' })).toThrow();
  });

  it('rejects partial dims', () => {
    expect(() => UploadImageSchema.parse({ title: 'x', width: 10 })).toThrow();
    expect(() => UploadImageSchema.parse({ title: 'x', height: 10 })).toThrow();
  });

  it('rejects negative dims', () => {
    expect(() => UploadImageSchema.parse({ title: 'x', width: -1, height: 1 })).toThrow();
  });
});

describe('ListImagesSchema', () => {
  it('defaults page=1 limit=20', () => {
    const r = ListImagesSchema.parse({});
    expect(r.page).toBe(1);
    expect(r.limit).toBe(20);
  });

  it('coerces strings', () => {
    const r = ListImagesSchema.parse({ page: '3', limit: '50' });
    expect(r.page).toBe(3);
    expect(r.limit).toBe(50);
  });

  it('rejects limit > 100', () => {
    expect(() => ListImagesSchema.parse({ limit: 101 })).toThrow();
  });
});
