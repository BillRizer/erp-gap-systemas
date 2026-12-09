import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmailTemplateName,
  type EmailTemplatePayloadMap,
} from '@repo/shared';
import type { Configuration } from '../../config';
import { MailService } from '../../mail/mail.service';
import { SendTestEmailDto, TestEmailKind } from './dto/send-test-email.dto';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { paginateArray } from '../../common/helpers/paginate';

@Injectable()
export class AdminMailService {
  constructor(
    private readonly mailService: MailService,
    private readonly config: ConfigService<Configuration>,
  ) {}

  async sendTest(dto: SendTestEmailDto): Promise<{ jobId: string }> {
    if (dto.kind === TestEmailKind.Plain) {
      if (!dto.subject?.trim() || !dto.body?.trim()) {
        throw new BadRequestException('subject and body are required for plain emails');
      }
      const job = await this.mailService.sendPlain(
        dto.to,
        dto.subject.trim(),
        dto.body.trim(),
      );
      return { jobId: String(job.id) };
    }

    if (!dto.template) {
      throw new BadRequestException('template is required');
    }

    const payload = this.samplePayload(dto.template, dto.to);
    const job = await this.mailService.send(dto.to, dto.template, payload, {
      subject: `[TESTE] ${this.templateLabel(dto.template)}`,
    });
    return { jobId: String(job.id) };
  }

  listTemplates(query: ListQueryDto) {
    const templates = Object.values(EmailTemplateName).map((id) => ({
      id,
      label: this.templateLabel(id),
    }));
    return paginateArray(templates, query, ['id', 'label']);
  }

  private samplePayload<T extends EmailTemplateName>(
    template: T,
    to: string,
  ): EmailTemplatePayloadMap[T] {
    const frontendUrl = this.config.get('frontend.url', { infer: true }) ?? 'http://localhost:3000';
    const userName = to.split('@')[0]?.replace(/[._-]/g, ' ') ?? 'Usuário';

    switch (template) {
      case EmailTemplateName.MagicLink:
        return {
          userName,
          magicLinkUrl: `${frontendUrl}/auth/magic-link?token=test-token`,
          expiresInMinutes: 15,
        } as EmailTemplatePayloadMap[T];
      case EmailTemplateName.ForgotPassword:
        return {
          userName,
          resetUrl: `${frontendUrl}/auth/reset-password?token=test-token`,
          expiresInHours: 24,
        } as EmailTemplatePayloadMap[T];
      default:
        throw new BadRequestException(`Unknown template: ${template}`);
    }
  }

  private templateLabel(template: EmailTemplateName): string {
    const labels: Record<EmailTemplateName, string> = {
      [EmailTemplateName.MagicLink]: 'Magic link',
      [EmailTemplateName.ForgotPassword]: 'Redefinição de senha',
    };
    return labels[template] ?? template;
  }
}
