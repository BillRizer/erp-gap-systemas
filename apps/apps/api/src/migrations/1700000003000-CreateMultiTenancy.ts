import { MigrationInterface, QueryRunner } from 'typeorm';

const TENANT_PERMISSION_KEYS = [
  'tenant.users.read',
  'tenant.users.write',
  'tenant.groups.read',
  'tenant.groups.write',
] as const;

const ADMIN_TENANT_PERMISSION_KEYS = [
  'admin.tenants.read',
  'admin.tenants.write',
  'admin.features.read',
  'admin.features.write',
] as const;

export class CreateMultiTenancy1700000003000 implements MigrationInterface {
  name = 'CreateMultiTenancy1700000003000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tenants" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "slug" character varying(64) NOT NULL,
        "name" character varying(128) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_tenants_slug" UNIQUE ("slug"),
        CONSTRAINT "PK_tenants" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "features" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "slug" character varying(64) NOT NULL,
        "name" character varying(128) NOT NULL,
        "description" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_features_slug" UNIQUE ("slug"),
        CONSTRAINT "PK_features" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "feature_permissions" (
        "feature_id" uuid NOT NULL,
        "permission_key" character varying(190) NOT NULL,
        CONSTRAINT "PK_feature_permissions" PRIMARY KEY ("feature_id", "permission_key"),
        CONSTRAINT "FK_feature_permissions_feature" FOREIGN KEY ("feature_id") REFERENCES "features"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "tenant_features" (
        "tenant_id" uuid NOT NULL,
        "feature_id" uuid NOT NULL,
        CONSTRAINT "PK_tenant_features" PRIMARY KEY ("tenant_id", "feature_id"),
        CONSTRAINT "FK_tenant_features_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_tenant_features_feature" FOREIGN KEY ("feature_id") REFERENCES "features"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "permission_group_features" (
        "permission_group_id" uuid NOT NULL,
        "feature_id" uuid NOT NULL,
        CONSTRAINT "PK_permission_group_features" PRIMARY KEY ("permission_group_id", "feature_id"),
        CONSTRAINT "FK_pgf_group" FOREIGN KEY ("permission_group_id") REFERENCES "permission_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pgf_feature" FOREIGN KEY ("feature_id") REFERENCES "features"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "tenant_id" uuid,
      ADD CONSTRAINT "FK_users_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_users_tenant_id" ON "users" ("tenant_id")`,
    );

    await queryRunner.query(`
      ALTER TABLE "permission_groups"
      ADD COLUMN "tenant_id" uuid,
      ADD CONSTRAINT "FK_permission_groups_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_permission_groups_tenant_id" ON "permission_groups" ("tenant_id")`,
    );

    await queryRunner.query(
      `ALTER TABLE "permission_groups" DROP CONSTRAINT "UQ_permission_groups_slug"`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_permission_groups_system_slug"
      ON "permission_groups" ("slug")
      WHERE "tenant_id" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_permission_groups_tenant_slug"
      ON "permission_groups" ("tenant_id", "slug")
      WHERE "tenant_id" IS NOT NULL
    `);

    await queryRunner.query(`
      INSERT INTO "features" ("slug", "name", "description") VALUES
        ('example', 'Example module', 'Example items CRUD')
    `);
    await queryRunner.query(`
      INSERT INTO "feature_permissions" ("feature_id", "permission_key")
      SELECT f.id, p.key
      FROM "features" f
      CROSS JOIN (VALUES ('example.items.read'), ('example.items.write')) AS p(key)
      WHERE f.slug = 'example'
    `);

    await queryRunner.query(`
      INSERT INTO "permission_groups" ("slug", "name", "description", "tenant_id") VALUES
        ('manager', 'Manager', 'Tenant-scoped user and group management', NULL)
    `);
    await queryRunner.query(`
      INSERT INTO "permission_group_permissions" ("permission_group_id", "permission_key")
      SELECT pg.id, p.key
      FROM "permission_groups" pg
      CROSS JOIN (VALUES ${TENANT_PERMISSION_KEYS.map((k) => `('${k}')`).join(', ')}) AS p(key)
      WHERE pg.slug = 'manager'
    `);

    await queryRunner.query(`
      INSERT INTO "permission_group_permissions" ("permission_group_id", "permission_key")
      SELECT pg.id, p.key
      FROM "permission_groups" pg
      CROSS JOIN (VALUES ${ADMIN_TENANT_PERMISSION_KEYS.map((k) => `('${k}')`).join(', ')}) AS p(key)
      WHERE pg.slug = 'admin'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_permission_groups_tenant_slug"`);
    await queryRunner.query(`DROP INDEX "UQ_permission_groups_system_slug"`);
    await queryRunner.query(
      `ALTER TABLE "permission_groups" ADD CONSTRAINT "UQ_permission_groups_slug" UNIQUE ("slug")`,
    );

    for (const key of ADMIN_TENANT_PERMISSION_KEYS) {
      await queryRunner.query(
        `DELETE FROM "permission_group_permissions" WHERE permission_key = $1`,
        [key],
      );
    }
    await queryRunner.query(
      `DELETE FROM "permission_groups" WHERE slug = 'manager'`,
    );

    await queryRunner.query(`ALTER TABLE "permission_groups" DROP COLUMN "tenant_id"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "tenant_id"`);

    await queryRunner.query(`DROP TABLE "permission_group_features"`);
    await queryRunner.query(`DROP TABLE "tenant_features"`);
    await queryRunner.query(`DROP TABLE "feature_permissions"`);
    await queryRunner.query(`DROP TABLE "features"`);
    await queryRunner.query(`DROP TABLE "tenants"`);
  }
}
