import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  EMAIL_JOB_SEND,
  EMAIL_JOB_SEND_PLAIN,
  EMAIL_QUEUE_NAME,
  type SendEmailJobPayload,
  type SendPlainEmailJobPayload,
} from '@repo/shared';
import type { EmailSenderService } from '@repo/mail';
import { EMAIL_SENDER } from './mail.tokens';

@Processor(EMAIL_QUEUE_NAME, {
  limiter: { max: 10, duration: 1000 },
})
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(
    @Inject(EMAIL_SENDER)
    private readonly emailSender: EmailSenderService,
  ) {
    super();
  }

  async process(job: Job<SendEmailJobPayload | SendPlainEmailJobPayload>): Promise<void> {
    if (job.name === EMAIL_JOB_SEND_PLAIN) {
      const data = job.data as SendPlainEmailJobPayload;
      await this.emailSender.sendPlain(data.to, data.subject, data.body);
      this.logger.log(`Plain email sent to ${data.to}`);
      return;
    }

    if (job.name !== EMAIL_JOB_SEND) {
      this.logger.warn(`Unknown email job: ${job.name}`);
      return;
    }

    const data = job.data as SendEmailJobPayload;
    
    await this.emailSender.sendFromJob(data);
    this.logger.log(`Email sent to ${data.to} (${data.template})`);
  }
}
