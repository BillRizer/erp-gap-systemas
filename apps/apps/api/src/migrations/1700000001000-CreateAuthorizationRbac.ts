import { MigrationInterface, QueryRunner } from 'typeorm';

const PERMISSION_KEYS = [
  'admin.access.manage',
  'admin.users.read',
  'admin.users.write',
  'example.items.read',
  'example.items.write',
] as const;

export class CreateAuthorizationRbac1700000001000 implements MigrationInterface {
  name = 'CreateAuthorizationRbac1700000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "permission_groups" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "slug" character varying(64) NOT NULL,
        "name" character varying(128) NOT NULL,
        "description" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_permission_groups_slug" UNIQUE ("slug"),
        CONSTRAINT "PK_permission_groups" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "permission_group_permissions" (
        "permission_group_id" uuid NOT NULL,
        "permission_key" character varying(190) NOT NULL,
        CONSTRAINT "PK_permission_group_permissions" PRIMARY KEY ("permission_group_id", "permission_key"),
        CONSTRAINT "FK_pgp_group" FOREIGN KEY ("permission_group_id") REFERENCES "permission_groups"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "user_permission_groups" (
        "user_id" uuid NOT NULL,
        "permission_group_id" uuid NOT NULL,
        CONSTRAINT "PK_user_permission_groups" PRIMARY KEY ("user_id", "permission_group_id"),
        CONSTRAINT "FK_upg_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_upg_group" FOREIGN KEY ("permission_group_id") REFERENCES "permission_groups"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "user_permissions" (
        "user_id" uuid NOT NULL,
        "permission_key" character varying(190) NOT NULL,
        CONSTRAINT "PK_user_permissions" PRIMARY KEY ("user_id", "permission_key"),
        CONSTRAINT "FK_up_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_user_permission_groups_user_id" ON "user_permission_groups" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_user_permission_groups_group_id" ON "user_permission_groups" ("permission_group_id")`,
    );

    await queryRunner.query(`
      INSERT INTO "permission_groups" ("slug", "name", "description") VALUES
        ('admin', 'Administrator', 'Full access'),
        ('user', 'User', 'Default application user')
    `);

    await queryRunner.query(`
      INSERT INTO "permission_group_permissions" ("permission_group_id", "permission_key")
      SELECT pg.id, p.key
      FROM "permission_groups" pg
      CROSS JOIN (VALUES ${PERMISSION_KEYS.map((k) => `('${k}')`).join(', ')}) AS p(key)
      WHERE pg.slug = 'admin'
    `);

    await queryRunner.query(`
      INSERT INTO "permission_group_permissions" ("permission_group_id", "permission_key")
      SELECT pg.id, p.key
      FROM "permission_groups" pg
      CROSS JOIN (VALUES ('example.items.read')) AS p(key)
      WHERE pg.slug = 'user'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "user_permissions"`);
    await queryRunner.query(`DROP TABLE "user_permission_groups"`);
    await queryRunner.query(`DROP TABLE "permission_group_permissions"`);
    await queryRunner.query(`DROP TABLE "permission_groups"`);
  }
}
