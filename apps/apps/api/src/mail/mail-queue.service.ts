import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import {
  EMAIL_JOB_SEND,
  EMAIL_JOB_SEND_PLAIN,
  EMAIL_QUEUE_NAME,
  EmailTemplateName,
  type EmailTemplatePayloadMap,
  type SendEmailJobPayload,
  type SendPlainEmailJobPayload,
} from '@repo/shared';

@Injectable()
export class MailQueueService {
  constructor(
    @InjectQueue(EMAIL_QUEUE_NAME)
    private readonly queue: Queue<SendEmailJobPayload | SendPlainEmailJobPayload>,
  ) {}

  enqueue<T extends EmailTemplateName>(
    to: string,
    template: T,
    payload: EmailTemplatePayloadMap[T],
    options?: { subject?: string; jobId?: string },
  ) {
    return this.queue.add(
      EMAIL_JOB_SEND,
      { to, template, payload, subject: options?.subject },
      { jobId: options?.jobId },
    );
  }

  enqueuePlain(to: string, subject: string, body: string, options?: { jobId?: string }) {
    const payload: SendPlainEmailJobPayload = { to, subject, body };
    return this.queue.add(EMAIL_JOB_SEND_PLAIN, payload, {
      jobId: options?.jobId,
    });
  }
}
