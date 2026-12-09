import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EXAMPLE_QUEUE_NAME } from '@repo/shared';
import { ExampleItemEntity } from './entities/example-item.entity';
import { ExampleRepository } from './example.repository';
import { ExampleQueueService } from './example-queue.service';
import { ExampleService } from './example.service';
import { ExampleController } from './example.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([ExampleItemEntity]),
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
  controllers: [ExampleController],
  providers: [ExampleRepository, ExampleQueueService, ExampleService],
  exports: [ExampleService],
})
export class ExampleModule {}
