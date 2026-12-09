import { z } from 'zod';

export const emailSchema = z
  .string()
  .email()
  .transform((value) => value.toLowerCase().trim())
  .refine(
    (value) => process.env.NODE_ENV !== 'production' || /^[^+]+@/.test(value),
    { message: 'Email alias (+) is not allowed' },
  );
