import { z } from 'zod';

export const setTenantFeaturesSchema = z.object({
  featureIds: z.array(z.string().uuid()),
});

export type SetTenantFeaturesDto = z.infer<typeof setTenantFeaturesSchema>;
