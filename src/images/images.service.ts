import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v7 as uuidv7 } from 'uuid';
import { ImagesRepository } from './images.repository';
import { StorageService } from './storage.service';
import { ImageProcessor, EXT_BY_FORMAT } from './image-processor';
import { ImageRow } from './image.entity';
import { ImageResponseDto, PaginatedImagesDto } from './dto/image-response.dto';
import { ContextLogger } from '../common/logging/context-logger';

export interface UploadInput {
  title: string;
  width?: number;
  height?: number;
  file: { buffer: Buffer; mimetype: string; size: number; originalname: string };
}

@Injectable()
export class ImagesService {
  private readonly logger = new ContextLogger(ImagesService.name);

  constructor(
    private readonly repo: ImagesRepository,
    private readonly storage: StorageService,
    private readonly processor: ImageProcessor,
    private readonly config: ConfigService,
  ) {}

  async upload(input: UploadInput): Promise<ImageResponseDto> {
    if (!input.file?.buffer?.length) throw new BadRequestException('File is required');

    const id = uuidv7();
    const original = await this.processor.inspect(input.file.buffer);
    const originalExt = EXT_BY_FORMAT[original.format];
    const originalFilename = `${id}-orig.${originalExt}`;
    this.logger.log(
      `upload start id=${id} title="${input.title}" bytes=${input.file.size} mime=${input.file.mimetype} resize=${input.width ?? '-'}x${input.height ?? '-'}`,
    );

    const processed = await this.processor.process({
      buffer: input.file.buffer,
      width: input.width,
      height: input.height,
    });
    const servedExt = EXT_BY_FORMAT[processed.format];
    const filename = `${id}.${servedExt}`;

    await this.storage.write(originalFilename, input.file.buffer);
    try {
      await this.storage.write(filename, processed.buffer);
    } catch (err) {
      this.logger.error(`upload write-served failed id=${id}: ${(err as Error).message}`);
      await this.storage.delete(originalFilename);
      throw err;
    }

    const row: ImageRow = {
      id,
      title: input.title,
      filename,
      original_filename: originalFilename,
      mime_type: processed.mime,
      width: processed.width,
      height: processed.height,
      size_bytes: processed.buffer.length,
      created_at: new Date().toISOString(),
    };
    try {
      await this.repo.insert(row);
    } catch (err) {
      this.logger.error(`upload db-insert failed id=${id}: ${(err as Error).message}`);
      await this.storage.delete(filename);
      await this.storage.delete(originalFilename);
      throw err;
    }

    this.logger.log(
      `upload done id=${id} served=${filename} ${processed.width}x${processed.height} ${processed.buffer.length}b`,
    );
    return this.toDto(row);
  }

  async findOne(id: string): Promise<ImageResponseDto> {
    const row = await this.repo.findById(id);
    if (!row) {
      this.logger.warn(`findOne miss id=${id}`);
      throw new NotFoundException(`Image not found: ${id}`);
    }
    this.logger.log(`findOne hit id=${id}`);
    return this.toDto(row);
  }

  async list(params: { title?: string; page: number; limit: number }): Promise<PaginatedImagesDto> {
    const { rows, total } = await this.repo.list(params);
    this.logger.log(
      `list title="${params.title ?? ''}" page=${params.page} limit=${params.limit} total=${total} returned=${rows.length}`,
    );
    return {
      data: rows.map((r) => this.toDto(r)),
      page: params.page,
      limit: params.limit,
      total,
    };
  }

  private toDto(row: ImageRow): ImageResponseDto {
    const base = (this.config.get<string>('APP_BASE_URL') ?? '').replace(/\/+$/, '');
    return {
      id: row.id,
      url: `${base}/static/images/${row.filename}`,
      title: row.title,
      width: row.width,
      height: row.height,
    };
  }
}
