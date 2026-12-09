import { z } from 'zod';

export const magicLinkVerifySchema = z.object({
  token: z.string().min(1),
});

export type MagicLinkVerifyDto = z.infer<typeof magicLinkVerifySchema>;
