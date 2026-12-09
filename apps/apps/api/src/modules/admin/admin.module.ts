import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationModule } from '../authorization/authorization.module';
import { TenantsModule } from '../tenants/tenants.module';
import { UserEntity } from '../users/entities/user.entity';
import { ProfileEntity } from '../users/entities/profile.entity';
import { UserApprovalStatusEntity } from '../users/entities/user-approval-status.entity';
import { UserApprovalStatusRepository } from '../users/user-approval-status.repository';
import { AdminUsersRepository } from './admin-users.repository';
import { AdminUsersService } from './admin-users.service';
import { AdminAccessService } from './admin-access.service';
import { AdminUsersController } from './admin-users.controller';
import { AdminAccessController } from './admin-access.controller';
import { MailModule } from '../../mail/mail.module';
import { AdminMailController } from './admin-mail.controller';
import { AdminMailService } from './admin-mail.service';

@Module({
  imports: [
    AuthorizationModule,
    TenantsModule,
    MailModule,
    TypeOrmModule.forFeature([
      UserEntity,
      ProfileEntity,
      UserApprovalStatusEntity,
    ]),
  ],
  controllers: [
    AdminUsersController,
    AdminAccessController,
    AdminMailController,
  ],
  providers: [
    AdminUsersRepository,
    AdminUsersService,
    AdminAccessService,
    AdminMailService,
    UserApprovalStatusRepository,
  ],
})
export class AdminModule {}
