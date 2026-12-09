import { Injectable } from '@nestjs/common';
import {
  EmailTemplateName,
  type EmailTemplatePayloadMap,
} from '@repo/shared';
import { MailQueueService } from './mail-queue.service';

@Injectable()
export class MailService {
  constructor(private readonly mailQueue: MailQueueService) {}

  send<T extends EmailTemplateName>(
    to: string,
    template: T,
    payload: EmailTemplatePayloadMap[T],
    options?: { subject?: string },
  ) {
    return this.mailQueue.enqueue(to, template, payload, options);
  }

  sendMagicLinkEmail(to: string, magicLinkUrl: string, expiresInMinutes: number) {
    const userName = displayNameFromEmail(to);
    return this.send(to, EmailTemplateName.MagicLink, {
      userName,
      magicLinkUrl,
      expiresInMinutes,
    });
  }

  sendForgotPasswordEmail(
    to: string,
    resetUrl: string,
    expiresInHours: number,
  ) {
    const userName = displayNameFromEmail(to);
    return this.send(to, EmailTemplateName.ForgotPassword, {
      userName,
      resetUrl,
      expiresInHours,
    });
  }

  sendPlain(to: string, subject: string, body: string) {
    return this.mailQueue.enqueuePlain(to, subject, body);
  }
}

function displayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? email;
  return local.replace(/[._-]/g, ' ');
}
