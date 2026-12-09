import { z } from 'zod';

export const updateTenantUserSchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().nullish(),
});

export type UpdateTenantUserDto = z.infer<typeof updateTenantUserSchema>;
