import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermission } from '../authorization/permission.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListQueryDto, listQuerySchema } from '../../common/dto/list-query.dto';
import { AdminMailService } from './admin-mail.service';
import { SendTestEmailDto, sendTestEmailSchema } from './dto/send-test-email.dto';

@Controller('admin/mail')
export class AdminMailController {
  constructor(private readonly adminMailService: AdminMailService) {}

  @Get('templates')
  @RequirePermission('admin.users.write')
  listTemplates(@Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto) {
    return this.adminMailService.listTemplates(query);
  }

  @Post('test')
  @RequirePermission('admin.users.write')
  @HttpCode(HttpStatus.ACCEPTED)
  sendTest(@Body(new ZodValidationPipe(sendTestEmailSchema)) dto: SendTestEmailDto) {
    return this.adminMailService.sendTest(dto);
  }
}
