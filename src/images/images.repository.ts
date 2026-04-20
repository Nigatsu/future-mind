import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { KNEX_TOKEN } from '../database/knex.provider';
import { ImageRow } from './image.entity';

export interface ListFilter {
  title?: string;
  page: number;
  limit: number;
}

@Injectable()
export class ImagesRepository {
  constructor(@Inject(KNEX_TOKEN) private readonly db: Knex) {}

  async insert(row: ImageRow): Promise<void> {
    await this.db<ImageRow>('images').insert(row);
  }

  async findById(id: string): Promise<ImageRow | undefined> {
    return this.db<ImageRow>('images').where({ id }).first();
  }

  async list(filter: ListFilter): Promise<{ rows: ImageRow[]; total: number }> {
    const base = this.db<ImageRow>('images');
    const countQ = this.db<ImageRow>('images');
    if (filter.title) {
      const pattern = `%${filter.title}%`;
      base.whereRaw('title LIKE ? COLLATE NOCASE', [pattern]);
      countQ.whereRaw('title LIKE ? COLLATE NOCASE', [pattern]);
    }
    const offset = (filter.page - 1) * filter.limit;
    const [rows, countResult] = await Promise.all([
      base.clone().orderBy('created_at', 'desc').limit(filter.limit).offset(offset),
      countQ.clone().count<{ c: number }[]>({ c: '*' }),
    ]);
    const total = Number(countResult[0]?.c ?? 0);
    return { rows, total };
  }
}
