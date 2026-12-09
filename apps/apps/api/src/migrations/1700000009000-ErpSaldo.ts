import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Movimento acumulado por conta bancária (recebimentos − pagamentos + transferências), mantido por trigger.
 * Saldo da conta = saldo_inicial + erp_saldo.mov. Evita somar milhares de lançamentos a cada listagem.
 */
export class ErpSaldo1700000009000 implements MigrationInterface {
  name = 'ErpSaldo1700000009000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "erp_saldo" ("tenant_id" uuid NOT NULL, "conta_id" uuid NOT NULL PRIMARY KEY, "mov" numeric(18,2) NOT NULL DEFAULT 0)`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IX_erp_saldo_tenant" ON "erp_saldo" ("tenant_id")`);
    await q.query(`
      CREATE OR REPLACE FUNCTION erp_saldo_contrib(r erp_records, sign int) RETURNS void LANGUAGE plpgsql AS $$
      DECLARE v numeric; c text;
      BEGIN
        IF r.deleted_at IS NOT NULL THEN RETURN; END IF;
        IF r.resource = 'lancamentos' THEN
          c := r.data->>'conta_id';
          IF c IS NULL OR r.data->>'situacao' <> 'pago' THEN RETURN; END IF;
          v := COALESCE((r.data->>'valor_pago')::numeric, 0) * CASE WHEN r.data->>'tipo' = 'receita' THEN 1 ELSE -1 END * sign;
          INSERT INTO erp_saldo (tenant_id, conta_id, mov) VALUES (r.tenant_id, c::uuid, v) ON CONFLICT (conta_id) DO UPDATE SET mov = erp_saldo.mov + EXCLUDED.mov;
        ELSIF r.resource = 'transferencias' THEN
          v := COALESCE((r.data->>'valor')::numeric, 0) * sign;
          IF r.data->>'conta_destino_id' IS NOT NULL THEN
            INSERT INTO erp_saldo (tenant_id, conta_id, mov) VALUES (r.tenant_id, (r.data->>'conta_destino_id')::uuid, v) ON CONFLICT (conta_id) DO UPDATE SET mov = erp_saldo.mov + EXCLUDED.mov;
          END IF;
          IF r.data->>'conta_origem_id' IS NOT NULL THEN
            INSERT INTO erp_saldo (tenant_id, conta_id, mov) VALUES (r.tenant_id, (r.data->>'conta_origem_id')::uuid, -v) ON CONFLICT (conta_id) DO UPDATE SET mov = erp_saldo.mov + EXCLUDED.mov;
          END IF;
        END IF;
      END $$`);
    await q.query(`
      CREATE OR REPLACE FUNCTION erp_saldo_sync() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP IN ('UPDATE','DELETE') THEN PERFORM erp_saldo_contrib(OLD, -1); END IF;
        IF TG_OP IN ('INSERT','UPDATE') THEN PERFORM erp_saldo_contrib(NEW, 1); END IF;
        RETURN COALESCE(NEW, OLD);
      END $$`);
    await q.query(`DROP TRIGGER IF EXISTS erp_saldo_iu ON erp_records`);
    await q.query(`DROP TRIGGER IF EXISTS erp_saldo_d ON erp_records`);
    await q.query(`CREATE TRIGGER erp_saldo_iu AFTER INSERT OR UPDATE ON erp_records FOR EACH ROW WHEN (NEW.resource IN ('lancamentos','transferencias')) EXECUTE FUNCTION erp_saldo_sync()`);
    await q.query(`CREATE TRIGGER erp_saldo_d AFTER DELETE ON erp_records FOR EACH ROW WHEN (OLD.resource IN ('lancamentos','transferencias')) EXECUTE FUNCTION erp_saldo_sync()`);
    // carga inicial
    await q.query(`TRUNCATE erp_saldo`);
    await q.query(`
      INSERT INTO erp_saldo (tenant_id, conta_id, mov)
      SELECT tenant_id, conta_id, SUM(v) FROM (
        SELECT tenant_id, (data->>'conta_id')::uuid conta_id, (data->>'valor_pago')::numeric * CASE WHEN data->>'tipo'='receita' THEN 1 ELSE -1 END v
          FROM erp_records WHERE resource='lancamentos' AND deleted_at IS NULL AND data->>'situacao'='pago' AND data->>'conta_id' IS NOT NULL
        UNION ALL SELECT tenant_id, (data->>'conta_destino_id')::uuid, (data->>'valor')::numeric FROM erp_records WHERE resource='transferencias' AND deleted_at IS NULL AND data->>'conta_destino_id' IS NOT NULL
        UNION ALL SELECT tenant_id, (data->>'conta_origem_id')::uuid, -(data->>'valor')::numeric FROM erp_records WHERE resource='transferencias' AND deleted_at IS NULL AND data->>'conta_origem_id' IS NOT NULL
      ) t GROUP BY tenant_id, conta_id`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TRIGGER IF EXISTS erp_saldo_iu ON erp_records`);
    await q.query(`DROP TRIGGER IF EXISTS erp_saldo_d ON erp_records`);
    await q.query(`DROP FUNCTION IF EXISTS erp_saldo_sync()`);
    await q.query(`DROP FUNCTION IF EXISTS erp_saldo_contrib(erp_records, int)`);
    await q.query(`DROP TABLE IF EXISTS erp_saldo`);
  }
}
