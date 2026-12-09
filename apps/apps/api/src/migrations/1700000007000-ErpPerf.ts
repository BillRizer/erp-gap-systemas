import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Performance com volume:
 *  - índices parciais para os filtros mais usados (vendas, lançamentos)
 *  - erp_refs: "quem referencia quem", mantida por trigger, para a checagem de integridade na exclusão
 *    (antes: varredura de data::text LIKE em todos os registros da empresa).
 */
export class ErpPerf1700000007000 implements MigrationInterface {
  name = 'ErpPerf1700000007000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_vendas_status" ON "erp_records" ("tenant_id", (data->>'status'), (data->>'data_faturamento')) WHERE resource = 'vendas' AND deleted_at IS NULL`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_vendas_cliente" ON "erp_records" ("tenant_id", (data->>'cliente_id')) WHERE resource = 'vendas' AND deleted_at IS NULL`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_lanc_situacao" ON "erp_records" ("tenant_id", (data->>'tipo'), (data->>'situacao'), (data->>'vencimento')) WHERE resource = 'lancamentos' AND deleted_at IS NULL`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_lanc_conta" ON "erp_records" ("tenant_id", (data->>'conta_id')) WHERE resource = 'lancamentos' AND deleted_at IS NULL`);

    await q.query(`
      CREATE TABLE IF NOT EXISTS "erp_refs" (
        "tenant_id" uuid NOT NULL,
        "target_id" uuid NOT NULL,
        "record_id" uuid NOT NULL REFERENCES "erp_records"("id") ON DELETE CASCADE,
        PRIMARY KEY ("target_id", "record_id")
      )`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_refs_record" ON "erp_refs" ("record_id")`);
    await q.query(`
      CREATE OR REPLACE FUNCTION erp_refs_sync() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP = 'UPDATE' THEN
          IF NEW.data IS NOT DISTINCT FROM OLD.data THEN RETURN NEW; END IF;
          DELETE FROM erp_refs WHERE record_id = NEW.id;
        END IF;
        INSERT INTO erp_refs (tenant_id, target_id, record_id)
        SELECT DISTINCT NEW.tenant_id, m[1]::uuid, NEW.id
        FROM regexp_matches(NEW.data::text, '"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"', 'g') m
        WHERE m[1]::uuid <> NEW.id;
        RETURN NEW;
      END $$`);
    await q.query(`DROP TRIGGER IF EXISTS erp_refs_trg ON erp_records`);
    await q.query(`CREATE TRIGGER erp_refs_trg AFTER INSERT OR UPDATE OF data ON erp_records FOR EACH ROW EXECUTE FUNCTION erp_refs_sync()`);
    // carga inicial dos registros existentes
    await q.query(`
      INSERT INTO erp_refs (tenant_id, target_id, record_id)
      SELECT DISTINCT r.tenant_id, m[1]::uuid, r.id
      FROM erp_records r CROSS JOIN LATERAL regexp_matches(r.data::text, '"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"', 'g') m
      WHERE m[1]::uuid <> r.id
      ON CONFLICT DO NOTHING`);
    await q.query(`ANALYZE erp_refs`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TRIGGER IF EXISTS erp_refs_trg ON erp_records`);
    await q.query(`DROP FUNCTION IF EXISTS erp_refs_sync()`);
    await q.query(`DROP TABLE IF EXISTS erp_refs`);
    for (const i of ['IX_erp_lanc_conta', 'IX_erp_lanc_situacao', 'IX_erp_vendas_cliente', 'IX_erp_vendas_status']) await q.query(`DROP INDEX IF EXISTS "${i}"`);
  }
}
