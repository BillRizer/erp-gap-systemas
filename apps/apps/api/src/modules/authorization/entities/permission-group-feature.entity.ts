import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { PermissionGroupEntity } from './permission-group.entity';
import { FeatureEntity } from '../../tenants/entities/feature.entity';

@Entity('permission_group_features')
export class PermissionGroupFeatureEntity {
  @PrimaryColumn({ name: 'permission_group_id', type: 'uuid' })
  permissionGroupId: string;

  @PrimaryColumn({ name: 'feature_id', type: 'uuid' })
  featureId: string;

  @ManyToOne(() => PermissionGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'permission_group_id' })
  permissionGroup: PermissionGroupEntity;

  @ManyToOne(() => FeatureEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'feature_id' })
  feature: FeatureEntity;
}
