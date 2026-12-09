export interface OutboundEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface EmailProviderPort {
  send(email: OutboundEmail): Promise<void>;
}

export const EMAIL_PROVIDER = Symbol('EMAIL_PROVIDER');
