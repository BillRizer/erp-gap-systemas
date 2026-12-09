import { z } from 'zod';
import { emailSchema } from '../../../common/dto/email.schema';

export const forgotPasswordRequestSchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordRequestDto = z.infer<
  typeof forgotPasswordRequestSchema
>;
