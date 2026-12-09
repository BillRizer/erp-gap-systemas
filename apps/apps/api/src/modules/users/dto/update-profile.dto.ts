import { z } from 'zod';

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, 'Name cannot be empty.').max(200),
  phone: z.string().max(50).nullish(),
  companyWebsite: z.string().max(300).nullish(),
  companyName: z.string().max(200).nullish(),
  companySlogan: z.string().max(300).nullish(),
});

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
