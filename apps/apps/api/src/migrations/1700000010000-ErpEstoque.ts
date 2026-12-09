import { MigrationInterface, QueryRunner } from 'typeorm';

/** Saldo de estoque por produto e depósito, mantido por trigger a partir do razão de movimentações. */
export class ErpEstoque1700000010000 implements MigrationInterface {
  name = 'ErpEstoque1700000010000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "erp_estoque" ("tenant_id" uuid NOT NULL, "produto_id" uuid NOT NULL, "deposito_id" uuid NOT NULL, "qtd" numeric(18,3) NOT NULL DEFAULT 0, PRIMARY KEY ("produto_id","deposito_id"))`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_estoque_tenant" ON "erp_estoque" ("tenant_id")`);
    await q.query(`
      CREATE OR REPLACE FUNCTION erp_estoque_sync() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE r erp_records; sign int; i int;
      BEGIN
        FOR i IN 1..2 LOOP
          IF i = 1 THEN
            IF TG_OP = 'INSERT' THEN CONTINUE; END IF;
            r := OLD; sign := -1;
          ELSE
            IF TG_OP = 'DELETE' THEN CONTINUE; END IF;
            r := NEW; sign := 1;
          END IF;
          IF r.deleted_at IS NULL AND r.data->>'produto_id' IS NOT NULL AND r.data->>'deposito_id' IS NOT NULL THEN
            INSERT INTO erp_estoque (tenant_id, produto_id, deposito_id, qtd)
            VALUES (r.tenant_id, (r.data->>'produto_id')::uuid, (r.data->>'deposito_id')::uuid, COALESCE((r.data->>'qtd_assinada')::numeric, 0) * sign)
            ON CONFLICT (produto_id, deposito_id) DO UPDATE SET qtd = erp_estoque.qtd + EXCLUDED.qtd;
          END IF;
        END LOOP;
        RETURN COALESCE(NEW, OLD);
      END $$`);
    await q.query(`DROP TRIGGER IF EXISTS erp_estoque_iu ON erp_records`);
    await q.query(`DROP TRIGGER IF EXISTS erp_estoque_d ON erp_records`);
    await q.query(`CREATE TRIGGER erp_estoque_iu AFTER INSERT OR UPDATE ON erp_records FOR EACH ROW WHEN (NEW.resource = 'movimentacoes') EXECUTE FUNCTION erp_estoque_sync()`);
    await q.query(`CREATE TRIGGER erp_estoque_d AFTER DELETE ON erp_records FOR EACH ROW WHEN (OLD.resource = 'movimentacoes') EXECUTE FUNCTION erp_estoque_sync()`);
    await q.query(`TRUNCATE erp_estoque`);
    await q.query(`
      INSERT INTO erp_estoque (tenant_id, produto_id, deposito_id, qtd)
      SELECT tenant_id, (data->>'produto_id')::uuid, (data->>'deposito_id')::uuid, SUM(COALESCE((data->>'qtd_assinada')::numeric, 0))
      FROM erp_records WHERE resource = 'movimentacoes' AND deleted_at IS NULL AND data->>'produto_id' IS NOT NULL AND data->>'deposito_id' IS NOT NULL
      GROUP BY 1, 2, 3`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TRIGGER IF EXISTS erp_estoque_iu ON erp_records`);
    await q.query(`DROP TRIGGER IF EXISTS erp_estoque_d ON erp_records`);
    await q.query(`DROP FUNCTION IF EXISTS erp_estoque_sync()`);
    await q.query(`DROP TABLE IF EXISTS erp_estoque`);
  }
}
