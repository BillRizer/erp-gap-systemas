import { z } from 'zod';

export const createTenantUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  phone: z.string().nullish(),
});

export type CreateTenantUserDto = z.infer<typeof createTenantUserSchema>;
