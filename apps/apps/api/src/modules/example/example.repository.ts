import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { ExampleItemEntity } from './entities/example-item.entity';
import {
  ListParams,
  PaginatedResponse,
  paginatedResponse,
  parseSort,
} from '../../common/helpers/paginate';

@Injectable()
export class ExampleRepository {
  constructor(
    @InjectRepository(ExampleItemEntity)
    private readonly repo: Repository<ExampleItemEntity>,
  ) {}

  findAll(): Promise<ExampleItemEntity[]> {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async findPaginated(
    params: ListParams,
  ): Promise<PaginatedResponse<ExampleItemEntity>> {
    const [data, total] = await this.repo.findAndCount({
      where: params.q ? { name: ILike(`%${params.q}%`) } : undefined,
      order: parseSort(params.sort, ['name', 'createdAt'], {
        createdAt: 'DESC',
      }),
      skip: (params.page - 1) * params.size,
      take: params.size,
    });
    return paginatedResponse(data, total, params.page, params.size);
  }

  findById(id: string): Promise<ExampleItemEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  create(name: string): Promise<ExampleItemEntity> {
    return this.repo.save(this.repo.create({ name }));
  }

  async update(id: string, name: string): Promise<ExampleItemEntity | null> {
    const item = await this.findById(id);
    if (!item) return null;
    item.name = name;
    return this.repo.save(item);
  }

  async remove(id: string): Promise<boolean> {
    const result = await this.repo.delete({ id });
    return (result.affected ?? 0) > 0;
  }
}
