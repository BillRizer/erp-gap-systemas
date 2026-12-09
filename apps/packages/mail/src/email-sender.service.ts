import {
  EmailTemplateName,
  type EmailTemplatePayloadMap,
  type SendEmailJobPayload,
} from '@repo/shared';
import type { EmailProviderPort } from './email-provider.port';
import { EMAIL_TEMPLATE_SUBJECTS } from './template-subjects';
import { TemplateRenderer } from './template-renderer';

export interface EmailSenderConfig {
  from: string;
}

export class EmailSenderService {
  constructor(
    private readonly provider: EmailProviderPort,
    private readonly renderer: TemplateRenderer,
    private readonly config: EmailSenderConfig,
  ) {}

  async sendPlain(to: string, subject: string, body: string): Promise<void> {
    const escaped = body
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const html = `<p>${escaped.replace(/\n/g, '<br>')}</p>`;

    await this.provider.send({
      from: this.config.from,
      to,
      subject,
      html,
      text: body,
    });
  }

  async sendFromJob<T extends EmailTemplateName>(
    job: SendEmailJobPayload<T>,
  ): Promise<void> {
    const subject =
      job.subject ?? EMAIL_TEMPLATE_SUBJECTS[job.template](job.payload);
    const html = this.renderer.render(job.template, job.payload);

    await this.provider.send({
      from: this.config.from,
      to: job.to,
      subject,
      html,
    });
  }
}
