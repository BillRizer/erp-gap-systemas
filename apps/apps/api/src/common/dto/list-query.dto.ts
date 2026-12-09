import { z } from 'zod';

export const listQuerySchema = z.object({
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional(),
});

export type ListQueryDto = z.infer<typeof listQuerySchema>;
