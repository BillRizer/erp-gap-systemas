import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ERP_QUEUE_NAME } from '@repo/shared';
import { ErpProcessor } from './erp.processor';

@Module({ imports: [BullModule.registerQueue({ name: ERP_QUEUE_NAME })], providers: [ErpProcessor] })
export class ErpWorkerModule {}
