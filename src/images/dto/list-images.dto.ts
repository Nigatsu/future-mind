import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const ListImagesSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export class ListImagesDto extends createZodDto(ListImagesSchema) {}
