import {
  EmailTemplateName,
  type EmailTemplatePayloadMap,
} from '@repo/shared';

type SubjectBuilder<T extends EmailTemplateName> = (
  payload: EmailTemplatePayloadMap[T],
) => string;

export const EMAIL_TEMPLATE_SUBJECTS: {
  [K in EmailTemplateName]: SubjectBuilder<K>;
} = {
  [EmailTemplateName.MagicLink]: () => 'Seu link de acesso',
  [EmailTemplateName.ForgotPassword]: () => 'Redefinição de senha',
};
