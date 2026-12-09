import { z } from 'zod';

export const createExampleItemSchema = z.object({
  name: z.string().min(1).max(255),
});

export type CreateExampleItemDto = z.infer<typeof createExampleItemSchema>;
