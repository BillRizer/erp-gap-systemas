import { z } from 'zod';
import { EmailTemplateName } from '@repo/shared';

export enum TestEmailKind {
  Template = 'template',
  Plain = 'plain',
}

export const sendTestEmailSchema = z
  .object({
    to: z.string().email(),
    kind: z.nativeEnum(TestEmailKind),
    template: z.nativeEnum(EmailTemplateName).optional(),
    subject: z.string().min(1).optional(),
    body: z.string().min(1).optional(),
  })
  .refine(
    (dto) =>
      dto.kind !== TestEmailKind.Plain || (!!dto.subject && !!dto.body),
    { message: 'subject and body are required for plain emails', path: ['subject'] },
  )
  .refine((dto) => dto.kind !== TestEmailKind.Template || !!dto.template, {
    message: 'template is required',
    path: ['template'],
  });

export type SendTestEmailDto = z.infer<typeof sendTestEmailSchema>;
