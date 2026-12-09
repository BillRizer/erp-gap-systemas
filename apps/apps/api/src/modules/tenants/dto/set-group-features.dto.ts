import { z } from 'zod';

export const setGroupFeaturesSchema = z.object({
  featureIds: z.array(z.string().uuid()),
});

export type SetGroupFeaturesDto = z.infer<typeof setGroupFeaturesSchema>;
