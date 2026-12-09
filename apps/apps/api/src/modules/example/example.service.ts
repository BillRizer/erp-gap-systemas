import { Injectable, NotFoundException } from '@nestjs/common';
import { ExampleRepository } from './example.repository';
import { ExampleQueueService } from './example-queue.service';
import { CreateExampleItemDto } from './dto/create-example-item.dto';
import { UpdateExampleItemDto } from './dto/update-example-item.dto';
import { ListQueryDto } from '../../common/dto/list-query.dto';

@Injectable()
export class ExampleService {
  constructor(
    private readonly repository: ExampleRepository,
    private readonly queueService: ExampleQueueService,
  ) {}

  list(query: ListQueryDto) {
    return this.repository.findPaginated(query);
  }

  dispatchExampleJob(message: string) {
    return this.queueService.enqueue({ message });
  }

  async findOne(id: string) {
    const item = await this.repository.findById(id);
    if (!item) throw new NotFoundException('Example item not found');
    return item;
  }

  create(dto: CreateExampleItemDto) {
    return this.repository.create(dto.name);
  }

  async update(id: string, dto: UpdateExampleItemDto) {
    const item = await this.repository.update(id, dto.name);
    if (!item) throw new NotFoundException('Example item not found');
    return item;
  }

  async remove(id: string) {
    const removed = await this.repository.remove(id);
    if (!removed) throw new NotFoundException('Example item not found');
  }
}
