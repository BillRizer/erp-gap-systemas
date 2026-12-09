import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import {
  EXAMPLE_JOB_SEND,
  EXAMPLE_QUEUE_NAME,
  type ExampleJobPayload,
} from '@repo/shared';

@Injectable()
export class ExampleQueueService {
  constructor(
    @InjectQueue(EXAMPLE_QUEUE_NAME)
    private readonly queue: Queue<ExampleJobPayload>,
  ) {}

  enqueue(payload: ExampleJobPayload, options?: { jobId?: string }) {
    return this.queue.add(EXAMPLE_JOB_SEND, payload, {
      jobId: options?.jobId,
    });
  }
}
