import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { UserEntity } from '../../users/entities/user.entity';
import { PermissionGroupEntity } from './permission-group.entity';

@Entity('user_permission_groups')
export class UserPermissionGroupEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @PrimaryColumn({ name: 'permission_group_id', type: 'uuid' })
  permissionGroupId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @ManyToOne(() => PermissionGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'permission_group_id' })
  permissionGroup: PermissionGroupEntity;
}
