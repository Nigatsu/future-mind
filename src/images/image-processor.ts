import { Injectable, BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export type SupportedFormat = 'jpeg' | 'png' | 'webp';

export interface ProcessInput {
  buffer: Buffer;
  width?: number;
  height?: number;
}

export interface ProcessResult {
  buffer: Buffer;
  format: SupportedFormat;
  mime: string;
  width: number;
  height: number;
  resized: boolean;
}

export const FORMAT_TO_MIME: Record<SupportedFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export const EXT_BY_FORMAT: Record<SupportedFormat, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
};

@Injectable()
export class ImageProcessor {
  async process(input: ProcessInput): Promise<ProcessResult> {
    const pipeline = sharp(input.buffer, { failOn: 'error' });
    const meta = await pipeline.metadata().catch(() => null);
    if (!meta || !meta.format) throw new BadRequestException('Uploaded file is not a valid image');

    const format = this.assertSupported(meta.format);
    const mime = FORMAT_TO_MIME[format];

    const wantsResize = typeof input.width === 'number' && typeof input.height === 'number';
    let processed = sharp(input.buffer, { failOn: 'error' });
    if (wantsResize) {
      processed = processed.resize({
        width: input.width,
        height: input.height,
        fit: 'inside',
        withoutEnlargement: false,
      });
    }
    processed = this.applyOptimization(processed, format);

    const { data, info } = await processed.toBuffer({ resolveWithObject: true });
    return {
      buffer: data,
      format,
      mime,
      width: info.width,
      height: info.height,
      resized: wantsResize,
    };
  }

  async inspect(
    buffer: Buffer,
  ): Promise<{ format: SupportedFormat; width: number; height: number; mime: string }> {
    const meta = await sharp(buffer, { failOn: 'error' })
      .metadata()
      .catch(() => null);
    if (!meta?.format || !meta.width || !meta.height) {
      throw new BadRequestException('Uploaded file is not a valid image');
    }
    const format = this.assertSupported(meta.format);
    return { format, width: meta.width, height: meta.height, mime: FORMAT_TO_MIME[format] };
  }

  private assertSupported(format: string): SupportedFormat {
    if (format === 'jpeg' || format === 'png' || format === 'webp') return format;
    throw new BadRequestException(`Unsupported image format: ${format}. Allowed: jpeg, png, webp`);
  }

  private applyOptimization(pipeline: sharp.Sharp, format: SupportedFormat): sharp.Sharp {
    switch (format) {
      case 'jpeg':
        return pipeline.jpeg({ quality: 85, mozjpeg: true });
      case 'png':
        return pipeline.png({ compressionLevel: 9 });
      case 'webp':
        return pipeline.webp({ quality: 85 });
    }
  }
}
