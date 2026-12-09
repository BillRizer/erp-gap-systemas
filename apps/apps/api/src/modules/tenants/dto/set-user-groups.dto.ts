import { z } from 'zod';

export const setUserGroupsSchema = z.object({
  groupIds: z.array(z.string().uuid()),
});

export type SetUserGroupsDto = z.infer<typeof setUserGroupsSchema>;
