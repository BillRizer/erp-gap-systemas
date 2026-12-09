import { z } from 'zod';
import { createTenantUserSchema } from './create-tenant-user.dto';

/** Admin global adiciona usuário à empresa; pode já defini-lo como admin da empresa. */
export const adminCreateTenantUserSchema = createTenantUserSchema.extend({
  isTenantAdmin: z.boolean().optional(),
});
export type AdminCreateTenantUserDto = z.infer<typeof adminCreateTenantUserSchema>;

export const setTenantAdminSchema = z.object({ userId: z.string().uuid() });
export type SetTenantAdminDto = z.infer<typeof setTenantAdminSchema>;
