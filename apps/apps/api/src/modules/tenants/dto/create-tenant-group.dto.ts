import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createTenantGroupSchema = z.object({
  slug: z.string().min(2).max(64).regex(slugRegex),
  name: z.string().min(1).max(128),
  description: z.string().nullish(),
});

export type CreateTenantGroupDto = z.infer<typeof createTenantGroupSchema>;
