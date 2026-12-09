import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ERP_QUEUE_NAME } from '@repo/shared';
import { ErpController } from './erp.controller';
import { ErpService } from './erp.service';
import { FeatureSyncService } from './feature-sync.service';
import { CertificateService } from './fiscal/certificate.service';
import { InternalController, InternalKeyGuard } from './internal.controller';
import { JobsService } from './jobs.service';
import { OpsController } from './ops.controller';
import { OpsService } from './ops.service';
import { StorageService } from './storage.service';

@Module({
  imports: [BullModule.registerQueue({ name: ERP_QUEUE_NAME })],
  controllers: [ErpController, OpsController, InternalController],
  providers: [InternalKeyGuard, ErpService, FeatureSyncService, OpsService, JobsService, StorageService, CertificateService],
  exports: [ErpService],
})
export class ErpModule {}
