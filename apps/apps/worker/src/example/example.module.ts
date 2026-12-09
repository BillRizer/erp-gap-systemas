import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { EXAMPLE_QUEUE_NAME } from '@repo/shared';
import { ExampleProcessor } from './example.processor';

@Module({
  imports: [
    BullModule.registerQueue({
      name: EXAMPLE_QUEUE_NAME,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 86400 },
        removeOnFail: { age: 604800 },
      },
    }),
  ],
  providers: [ExampleProcessor],
})
export class ExampleModule {}
