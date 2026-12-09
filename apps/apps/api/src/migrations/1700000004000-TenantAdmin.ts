import { MigrationInterface, QueryRunner } from 'typeorm';

export class TenantAdmin1700000004000 implements MigrationInterface {
  name = 'TenantAdmin1700000004000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "is_tenant_admin" boolean NOT NULL DEFAULT false`);
    // exatamente um admin por empresa
    await q.query(
      `CREATE UNIQUE INDEX "UQ_users_one_admin_per_tenant" ON "users" ("tenant_id") WHERE "is_tenant_admin" = true`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX "UQ_users_one_admin_per_tenant"`);
    await q.query(`ALTER TABLE "users" DROP COLUMN "is_tenant_admin"`);
  }
}
