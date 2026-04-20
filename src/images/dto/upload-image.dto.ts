import { createZodDto, zodToOpenAPI } from 'nestjs-zod';
import { z } from 'zod';

const positiveInt = z.coerce.number().int().positive().max(10000);

export const UploadImageSchema = z
  .object({
    title: z.string().trim().min(1).max(255),
    width: positiveInt.optional(),
    height: positiveInt.optional(),
  })
  .refine((v) => (v.width === undefined) === (v.height === undefined), {
    message: 'width and height must be provided together',
    path: ['width'],
  });

export class UploadImageDto extends createZodDto(UploadImageSchema) {}

export function uploadImageOpenApiSchema() {
  const generated = zodToOpenAPI(UploadImageSchema) as {
    type?: string;
    properties?: Record<string, unknown>;
    required?: string[];
  };
  const properties = {
    file: { type: 'string', format: 'binary' },
    ...(generated.properties ?? {}),
  };
  const required = Array.from(new Set(['file', ...(generated.required ?? ['title'])]));
  return { type: 'object', properties, required } as const;
}
