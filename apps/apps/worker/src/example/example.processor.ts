import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  EXAMPLE_QUEUE_NAME,
  EXAMPLE_JOB_SEND,
  type ExampleJobPayload,
} from '@repo/shared';

@Processor(EXAMPLE_QUEUE_NAME)
export class ExampleProcessor extends WorkerHost {
  private readonly logger = new Logger(ExampleProcessor.name);

  async process(job: Job<ExampleJobPayload>): Promise<void> {
    if (job.name !== EXAMPLE_JOB_SEND) {
      this.logger.warn(`Unknown job name: ${job.name}`);
      return;
    }
    this.logger.log(`Example job ${job.id}: ${job.data.message}`);
  }
}
