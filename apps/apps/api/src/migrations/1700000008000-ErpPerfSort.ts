import { MigrationInterface, QueryRunner } from 'typeorm';

/** Índices de ordenação padrão das listas de maior volume. */
export class ErpPerfSort1700000008000 implements MigrationInterface {
  name = 'ErpPerfSort1700000008000';
  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_mov_data" ON "erp_records" ("tenant_id", (data->>'data') DESC, "code" DESC) WHERE resource = 'movimentacoes' AND deleted_at IS NULL`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_pessoas_nome" ON "erp_records" ("tenant_id", (data->>'nome'), "code" DESC) WHERE resource = 'pessoas' AND deleted_at IS NULL`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_produtos_nome" ON "erp_records" ("tenant_id", (data->>'nome'), "code" DESC) WHERE resource = 'produtos' AND deleted_at IS NULL`);
  }
  public async down(q: QueryRunner): Promise<void> {
    for (const i of ['IX_erp_produtos_nome', 'IX_erp_pessoas_nome', 'IX_erp_mov_data']) await q.query(`DROP INDEX IF EXISTS "${i}"`);
  }
}
