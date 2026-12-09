import { z } from 'zod';
import { emailSchema } from '../../../common/dto/email.schema';

export const magicLinkRequestSchema = z.object({
  email: emailSchema,
});

export type MagicLinkRequestDto = z.infer<typeof magicLinkRequestSchema>;
