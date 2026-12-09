import { z } from 'zod';

export const searchQuerySchema = z.object({
  query: z.string().optional(),
  filters: z.record(z.string(), z.unknown()).optional(),
  sort: z
    .array(
      z.object({
        field: z.string(),
        order: z.enum(['asc', 'desc']),
      }),
    )
    .optional(),
  pagination: z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    })
    .optional(),
  fields: z.array(z.string()).optional(),
});

export type SearchQueryDto = z.infer<typeof searchQuerySchema>;
