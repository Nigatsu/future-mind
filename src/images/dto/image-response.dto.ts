import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const ImageResponseSchema = z.object({
  id: z.string().uuid(),
  url: z.string().url(),
  title: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const PaginatedImagesSchema = z.object({
  data: z.array(ImageResponseSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
});

export class ImageResponseDto extends createZodDto(ImageResponseSchema) {}
export class PaginatedImagesDto extends createZodDto(PaginatedImagesSchema) {}
