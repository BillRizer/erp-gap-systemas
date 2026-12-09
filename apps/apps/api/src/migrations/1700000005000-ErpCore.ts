import { MigrationInterface, QueryRunner } from 'typeorm';

export class ErpCore1700000005000 implements MigrationInterface {
  name = 'ErpCore1700000005000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await q.query(`
      CREATE TABLE "erp_records" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "resource" varchar(64) NOT NULL,
        "code" integer NOT NULL,
        "data" jsonb NOT NULL DEFAULT '{}',
        "search" text NOT NULL DEFAULT '',
        "active" boolean NOT NULL DEFAULT true,
        "created_by" uuid,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        CONSTRAINT "PK_erp_records" PRIMARY KEY ("id"),
        CONSTRAINT "FK_erp_records_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE UNIQUE INDEX "UQ_erp_records_code" ON "erp_records" ("tenant_id","resource","code")`);
    await q.query(`CREATE INDEX "IX_erp_records_list" ON "erp_records" ("tenant_id","resource","deleted_at","created_at" DESC)`);
    await q.query(`CREATE INDEX "IX_erp_records_search" ON "erp_records" USING gin ("search" gin_trgm_ops)`);
    await q.query(`CREATE INDEX "IX_erp_records_data" ON "erp_records" USING gin ("data" jsonb_path_ops)`);

    await q.query(`
      CREATE TABLE "erp_sequences" (
        "tenant_id" uuid NOT NULL, "resource" varchar(64) NOT NULL, "last" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_erp_sequences" PRIMARY KEY ("tenant_id","resource"),
        CONSTRAINT "FK_erp_sequences_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )`);
    // unicidade por empresa (CPF/CNPJ, SKU, ...) à prova de concorrência
    await q.query(`
      CREATE TABLE "erp_unique_keys" (
        "tenant_id" uuid NOT NULL, "resource" varchar(64) NOT NULL, "field" varchar(64) NOT NULL,
        "value" varchar(300) NOT NULL, "record_id" uuid NOT NULL,
        CONSTRAINT "PK_erp_unique_keys" PRIMARY KEY ("tenant_id","resource","field","value"),
        CONSTRAINT "FK_erp_unique_record" FOREIGN KEY ("record_id") REFERENCES "erp_records"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE INDEX "IX_erp_unique_record" ON "erp_unique_keys" ("record_id")`);
    // trilha de auditoria (Logs de Usuários)
    await q.query(`
      CREATE TABLE "erp_audit_log" (
        "id" bigserial PRIMARY KEY, "tenant_id" uuid NOT NULL, "user_id" uuid, "resource" varchar(64) NOT NULL,
        "record_id" uuid, "action" varchar(64) NOT NULL, "summary" text, "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX "IX_erp_audit_tenant" ON "erp_audit_log" ("tenant_id","created_at" DESC)`);
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const t of ['erp_audit_log', 'erp_unique_keys', 'erp_sequences', 'erp_records']) {
      await q.query(`DROP TABLE "${t}"`);
    }
  }
}
