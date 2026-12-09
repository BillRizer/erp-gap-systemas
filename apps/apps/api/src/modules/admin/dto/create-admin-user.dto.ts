import { z } from 'zod';

export const createAdminUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  phone: z.string().nullish(),
  tenantId: z.string().uuid().nullish(),
  approvalStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
});

export type CreateAdminUserDto = z.infer<typeof createAdminUserSchema>;
