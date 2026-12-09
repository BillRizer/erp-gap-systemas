import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProfileEntity } from './profile.entity';
import { UserApprovalStatusEntity } from './user-approval-status.entity';
import { TenantEntity } from '../../tenants/entities/tenant.entity';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ name: 'password_hash' })
  passwordHash: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ name: 'first_access_at', type: 'timestamptz', nullable: true })
  firstAccessAt: Date | null;

  @Column({ name: 'is_tenant_admin', type: 'boolean', default: false })
  isTenantAdmin: boolean;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @ManyToOne(() => TenantEntity, (tenant) => tenant.users, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'tenant_id' })
  tenant: TenantEntity | null;

  @OneToOne(() => ProfileEntity, (profile) => profile.user, { lazy: true })
  profile: Promise<ProfileEntity>;

  @OneToOne(() => UserApprovalStatusEntity, (status) => status.user, {
    lazy: true,
  })
  approvalStatus: Promise<UserApprovalStatusEntity | null>;
}
