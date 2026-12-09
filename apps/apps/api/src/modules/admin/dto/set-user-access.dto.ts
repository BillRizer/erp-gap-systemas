import { z } from 'zod';

export const setUserAccessSchema = z.object({
  groupIds: z.array(z.string().uuid()),
  extraPermissionKeys: z.array(z.string()),
});

export type SetUserAccessDto = z.infer<typeof setUserAccessSchema>;
