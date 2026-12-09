import { z } from 'zod';

export const updateTenantGroupSchema = z.object({
  name: z.string().min(1).max(128).optional(),
  description: z.string().nullish(),
});

export type UpdateTenantGroupDto = z.infer<typeof updateTenantGroupSchema>;
