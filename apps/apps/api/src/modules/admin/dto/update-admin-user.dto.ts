import { z } from 'zod';

export const updateAdminUserSchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().nullish(),
  tenantId: z.string().uuid().nullish(),
});

export type UpdateAdminUserDto = z.infer<typeof updateAdminUserSchema>;
