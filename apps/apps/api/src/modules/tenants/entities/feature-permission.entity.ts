import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { FeatureEntity } from './feature.entity';

@Entity('feature_permissions')
export class FeaturePermissionEntity {
  @PrimaryColumn({ name: 'feature_id', type: 'uuid' })
  featureId: string;

  @PrimaryColumn({ name: 'permission_key', type: 'varchar', length: 190 })
  permissionKey: string;

  @ManyToOne(() => FeatureEntity, (feature) => feature.permissions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'feature_id' })
  feature: FeatureEntity;
}
