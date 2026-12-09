import { MigrationInterface, QueryRunner } from 'typeorm';

export class ErpJobs1700000006000 implements MigrationInterface {
  name = 'ErpJobs1700000006000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE "erp_jobs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "type" varchar(40) NOT NULL,
        "title" varchar(200) NOT NULL,
        "params" jsonb NOT NULL DEFAULT '{}',
        "status" varchar(16) NOT NULL DEFAULT 'queued',
        "result_key" text, "result_name" text, "error" text,
        "created_by" uuid,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(), "finished_at" TIMESTAMP,
        CONSTRAINT "PK_erp_jobs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_erp_jobs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE INDEX "IX_erp_jobs_tenant" ON "erp_jobs" ("tenant_id","created_at" DESC)`);
    // consultas de saldo/estoque e vínculos por documento
    await q.query(`CREATE INDEX "IX_erp_mov_produto" ON "erp_records" ("tenant_id", (data->>'produto_id')) WHERE resource = 'movimentacoes' AND deleted_at IS NULL`);
    await q.query(`CREATE INDEX "IX_erp_lanc_origem" ON "erp_records" ("tenant_id", (data->>'origem_id')) WHERE resource = 'lancamentos' AND deleted_at IS NULL`);
    await q.query(`CREATE INDEX "IX_erp_lanc_venc" ON "erp_records" ("tenant_id", (data->>'vencimento')) WHERE resource = 'lancamentos' AND deleted_at IS NULL`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX "IX_erp_lanc_venc"`);
    await q.query(`DROP INDEX "IX_erp_lanc_origem"`);
    await q.query(`DROP INDEX "IX_erp_mov_produto"`);
    await q.query(`DROP TABLE "erp_jobs"`);
  }
}
