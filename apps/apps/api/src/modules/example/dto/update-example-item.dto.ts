import { z } from 'zod';
import { createExampleItemSchema } from './create-example-item.dto';

export const updateExampleItemSchema = createExampleItemSchema;

export type UpdateExampleItemDto = z.infer<typeof updateExampleItemSchema>;
