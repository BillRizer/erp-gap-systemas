import { z } from 'zod';

export const updateAccessGroupSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullish(),
  permissionKeys: z.array(z.string()).optional(),
});

export type UpdateAccessGroupDto = z.infer<typeof updateAccessGroupSchema>;
