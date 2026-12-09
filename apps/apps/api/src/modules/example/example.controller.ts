import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListQueryDto, listQuerySchema } from '../../common/dto/list-query.dto';
import { ExampleService } from './example.service';
import {
  CreateExampleItemDto,
  createExampleItemSchema,
} from './dto/create-example-item.dto';
import {
  UpdateExampleItemDto,
  updateExampleItemSchema,
} from './dto/update-example-item.dto';

@Controller('example/items')
export class ExampleController {
  constructor(private readonly exampleService: ExampleService) {}

  @Public()
  @Get()
  list(@Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto) {
    return this.exampleService.list(query);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.exampleService.findOne(id);
  }

  @Public()
  @Post()
  create(@Body(new ZodValidationPipe(createExampleItemSchema)) dto: CreateExampleItemDto) {
    return this.exampleService.create(dto);
  }

  @Public()
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateExampleItemSchema)) dto: UpdateExampleItemDto,
  ) {
    return this.exampleService.update(id, dto);
  }

  @Public()
  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.exampleService.remove(id);
    return { ok: true };
  }
}
