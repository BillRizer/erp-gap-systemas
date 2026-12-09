import type { EmailProviderPort, OutboundEmail } from './email-provider.port';

export interface MailgunConfig {
  apiUrl: string;
  domain: string;
  apiKey: string;
}

export class MailgunEmailProvider implements EmailProviderPort {
  constructor(private readonly config: MailgunConfig) {}

  async send(email: OutboundEmail): Promise<void> {
    // email disabled
    console.log('[email disabled]', {
      from: email.from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });

    /* email disabled — re-enable when Mailgun is available
    const base = this.config.apiUrl.replace(/\/$/, '');
    const url = `${base}/v3/${this.config.domain}/messages`;
    const auth = Buffer.from(`api:${this.config.apiKey}`).toString('base64');

    const body = new URLSearchParams({
      from: email.from,
      to: email.to,
      subject: email.subject,
      html: email.html,
    });
    if (email.text) {
      body.set('text', email.text);
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `Mailgun send failed (${response.status}): ${detail || response.statusText}`,
      );
    }
    */
  }
}
