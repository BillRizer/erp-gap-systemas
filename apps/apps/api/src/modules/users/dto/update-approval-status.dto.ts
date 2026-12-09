import { z } from 'zod';

export const updateApprovalStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']),
  reason: z.string().optional(),
});

export type UpdateApprovalStatusDto = z.infer<typeof updateApprovalStatusSchema>;
