import { describe, it, expect, beforeAll } from 'vitest';
import sharp from 'sharp';
import { BadRequestException } from '@nestjs/common';
import { ImageProcessor } from '../../src/images/image-processor';

async function makePng(w: number, h: number): Promise<Buffer> {
  return sharp({
    create: { width: w, height: h, channels: 3, background: { r: 10, g: 20, b: 30 } },
  })
    .png()
    .toBuffer();
}

describe('ImageProcessor', () => {
  let processor: ImageProcessor;
  let png: Buffer;

  beforeAll(async () => {
    processor = new ImageProcessor();
    png = await makePng(800, 600);
  });

  it('inspects a valid image', async () => {
    const info = await processor.inspect(png);
    expect(info.format).toBe('png');
    expect(info.width).toBe(800);
    expect(info.height).toBe(600);
    expect(info.mime).toBe('image/png');
  });

  it('rejects non-image input', async () => {
    await expect(processor.inspect(Buffer.from('hello world'))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('resizes preserving aspect ratio (fit inside)', async () => {
    const res = await processor.process({ buffer: png, width: 200, height: 200 });
    expect(res.resized).toBe(true);
    expect(Math.max(res.width, res.height)).toBeLessThanOrEqual(200);
    // aspect ~ 4:3 so scaled result should be 200x150
    expect(res.width).toBe(200);
    expect(res.height).toBe(150);
  });

  it('keeps original dims when width/height not provided', async () => {
    const res = await processor.process({ buffer: png });
    expect(res.resized).toBe(false);
    expect(res.width).toBe(800);
    expect(res.height).toBe(600);
  });

  it('preserves format on output', async () => {
    const jpg = await sharp({
      create: { width: 100, height: 100, channels: 3, background: '#fff' },
    })
      .jpeg()
      .toBuffer();
    const res = await processor.process({ buffer: jpg, width: 50, height: 50 });
    expect(res.format).toBe('jpeg');
    expect(res.mime).toBe('image/jpeg');
  });

  it('rejects unsupported format (gif)', async () => {
    const gif = await sharp({
      create: { width: 10, height: 10, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } },
    })
      .gif()
      .toBuffer();
    await expect(processor.inspect(gif)).rejects.toBeInstanceOf(BadRequestException);
  });
});
