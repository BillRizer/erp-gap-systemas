export enum EmailTemplateName {
  MagicLink = 'magic-link',
  ForgotPassword = 'forgot-password',
}

export interface MagicLinkPayload {
  userName: string;
  magicLinkUrl: string;
  expiresInMinutes: number;
}

export interface ForgotPasswordPayload {
  userName: string;
  resetUrl: string;
  expiresInHours: number;
}

export interface EmailTemplatePayloadMap {
  [EmailTemplateName.MagicLink]: MagicLinkPayload;
  [EmailTemplateName.ForgotPassword]: ForgotPasswordPayload;
}

export type EmailPayload<T extends EmailTemplateName> = EmailTemplatePayloadMap[T];

export interface SendEmailJobPayload<T extends EmailTemplateName = EmailTemplateName> {
  to: string;
  template: T;
  payload: EmailTemplatePayloadMap[T];
  /** Overrides the default subject for the template. */
  subject?: string;
}
