import { z } from 'zod';
import { emailSchema } from '../../../common/dto/email.schema';

export const signUpSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  fullName: z.string().min(1).max(200),
  phone: z.string().max(50).nullish(),
});

export type SignUpDto = z.infer<typeof signUpSchema>;
