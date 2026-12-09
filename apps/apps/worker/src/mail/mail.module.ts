import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { ConfigModule } from '../config';
import { EMAIL_QUEUE_NAME } from '@repo/shared';
import {
  EmailSenderService,
  MailgunEmailProvider,
  resolveMailTemplatesDir,
  TemplateRenderer,
} from '@repo/mail';
import type { Configuration } from '../config';
import { MailProcessor } from './mail.processor';
import { EMAIL_SENDER } from './mail.tokens';

@Module({
  imports: [
    ConfigModule,
    BullModule.registerQueue({
      name: EMAIL_QUEUE_NAME,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 86400 },
        removeOnFail: { age: 604800 },
      },
    }),
  ],
  providers: [
    MailProcessor,
    {
      provide: EMAIL_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Configuration>) => {
        const from = config.get('mail.from', { infer: true }) ?? 'noreply@example.com';
        const provider = new MailgunEmailProvider({
          apiUrl: config.get('mailgun.url', { infer: true }) ?? 'https://api.mailgun.net',
          domain: config.get('mailgun.domain', { infer: true }) ?? '',
          apiKey: config.get('mailgun.sendingKey', { infer: true }) ?? '',
        });
        const renderer = new TemplateRenderer(resolveMailTemplatesDir());
        return new EmailSenderService(provider, renderer, { from });
      },
    },
  ],
  exports: [EMAIL_SENDER],
})
export class MailModule {}
