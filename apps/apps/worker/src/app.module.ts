import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { ConfigModule } from './config';
import type { Configuration } from './config';
import { ExampleModule } from './example/example.module';
import { ErpWorkerModule } from './erp/erp.module';
import { MailModule } from './mail/mail.module';
import { AppService } from './app.service';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Configuration>) => ({
        connection: {
          host: config.get('redis.host', { infer: true }),
          port: config.get('redis.port', { infer: true }),
          password: config.get('redis.password', { infer: true }) || undefined,
        },
      }),
    }),
    ExampleModule,
    MailModule,
    ErpWorkerModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
