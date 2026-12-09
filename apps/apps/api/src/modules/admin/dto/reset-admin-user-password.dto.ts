import { z } from 'zod';

export const resetAdminUserPasswordSchema = z.object({
  password: z.string().min(8),
});

export type ResetAdminUserPasswordDto = z.infer<
  typeof resetAdminUserPasswordSchema
>;
