-- Carga de volume para testes de performance (empresa média/grande). Idempotente: apaga a carga anterior (data._seed = true).
-- Uso:  cat scripts/seed-volume.sql | docker exec -i database_postgres psql -U app_user -d <db> -v slug=demo -v pessoas=15000 -v produtos=8000 -v vendas=60000 -v despesas=25000 -v notas=3000
\set ON_ERROR_STOP on
\if :{?slug} \else \set slug demo \endif
\if :{?pessoas} \else \set pessoas 15000 \endif
\if :{?produtos} \else \set produtos 8000 \endif
\if :{?vendas} \else \set vendas 60000 \endif
\if :{?despesas} \else \set despesas 25000 \endif
\if :{?notas} \else \set notas 3000 \endif

BEGIN;
SET LOCAL synchronous_commit = off;
SET LOCAL maintenance_work_mem = '256MB';

CREATE FUNCTION pg_temp.cpf(n bigint) RETURNS text LANGUAGE plpgsql AS $$
DECLARE b text := lpad(((n * 3 + 100000001) % 1000000000)::text, 9, '0'); s int := 0; d1 int; d2 int; i int;
BEGIN
  FOR i IN 1..9 LOOP s := s + substr(b, i, 1)::int * (11 - i); END LOOP;
  d1 := 11 - s % 11; IF d1 >= 10 THEN d1 := 0; END IF;
  s := 0; FOR i IN 1..9 LOOP s := s + substr(b, i, 1)::int * (12 - i); END LOOP; s := s + d1 * 2;
  d2 := 11 - s % 11; IF d2 >= 10 THEN d2 := 0; END IF;
  RETURN b || d1 || d2;
END $$;

CREATE FUNCTION pg_temp.cnpj(n bigint) RETURNS text LANGUAGE plpgsql AS $$
DECLARE b text := lpad(((n * 7 + 10000019) % 100000000)::text, 8, '0') || '0001'; w1 int[] := '{5,4,3,2,9,8,7,6,5,4,3,2}'; w2 int[] := '{6,5,4,3,2,9,8,7,6,5,4,3,2}'; s int := 0; d1 int; d2 int; i int;
BEGIN
  FOR i IN 1..12 LOOP s := s + substr(b, i, 1)::int * w1[i]; END LOOP;
  d1 := 11 - s % 11; IF d1 >= 10 THEN d1 := 0; END IF;
  b := b || d1; s := 0;
  FOR i IN 1..13 LOOP s := s + substr(b, i, 1)::int * w2[i]; END LOOP;
  d2 := 11 - s % 11; IF d2 >= 10 THEN d2 := 0; END IF;
  RETURN b || d2;
END $$;

CREATE FUNCTION pg_temp.pick(a text[]) RETURNS text LANGUAGE sql AS $$ SELECT a[1 + floor(random() * array_length(a, 1))::int] $$;

CREATE TEMP TABLE cfg AS SELECT id AS tid FROM tenants WHERE slug = :'slug';
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM cfg) THEN RAISE EXCEPTION 'tenant não encontrado'; END IF; END $$;

-- limpa carga anterior
DELETE FROM erp_records WHERE tenant_id = (SELECT tid FROM cfg) AND data->>'_seed' = 'true';

CREATE TEMP TABLE base AS
SELECT r AS resource, COALESCE((SELECT max(code) FROM erp_records e WHERE e.tenant_id = (SELECT tid FROM cfg) AND e.resource = r), 0) AS b
FROM unnest(ARRAY['pessoas','produtos','depositos','contas-bancarias','formas-pagamento','vendas','lancamentos','movimentacoes','notas-entrada']) r;

-- ===== cadastros pequenos =====
CREATE TEMP TABLE t_dep AS SELECT n, gen_random_uuid() id, nome FROM (VALUES (1,'Matriz'),(2,'Filial Centro'),(3,'Centro de Distribuição')) v(n, nome);
INSERT INTO erp_records (id, tenant_id, resource, code, data, search)
SELECT id, (SELECT tid FROM cfg), 'depositos', (SELECT b FROM base WHERE resource='depositos') + n, jsonb_build_object('nome', nome, 'ativo', true, 'padrao', false, '_seed', true), lower(nome || ' ' || ((SELECT b FROM base WHERE resource='depositos') + n)) FROM t_dep;

CREATE TEMP TABLE t_conta AS SELECT n, gen_random_uuid() id, nome, tipo FROM (VALUES (1,'Banco do Brasil C/C','banco'),(2,'Itaú C/C','banco'),(3,'Caixa Geral','caixa')) v(n, nome, tipo);
INSERT INTO erp_records (id, tenant_id, resource, code, data, search)
SELECT id, (SELECT tid FROM cfg), 'contas-bancarias', (SELECT b FROM base WHERE resource='contas-bancarias') + n, jsonb_build_object('nome', nome, 'tipo', tipo, 'ativo', true, 'saldo_inicial', 50000, '_seed', true), lower(nome || ' ' || ((SELECT b FROM base WHERE resource='contas-bancarias') + n)) FROM t_conta;

CREATE TEMP TABLE t_forma AS SELECT n, gen_random_uuid() id, nome, meio, parcelas, prazo FROM (VALUES (1,'Dinheiro','01',1,0),(2,'PIX','17',1,0),(3,'Cartão de Crédito 3x','03',3,30),(4,'Boleto 30 dias','15',1,30)) v(n, nome, meio, parcelas, prazo);
INSERT INTO erp_records (id, tenant_id, resource, code, data, search)
SELECT id, (SELECT tid FROM cfg), 'formas-pagamento', (SELECT b FROM base WHERE resource='formas-pagamento') + n,
  jsonb_build_object('nome', nome, 'meio', meio, 'ativo', true, 'parcelas', parcelas, 'intervalo_dias', 30, 'prazo_primeira', prazo, 'baixa_automatica', meio IN ('01','17'), '_seed', true) || CASE WHEN meio IN ('01','17') THEN jsonb_build_object('conta_id', (SELECT id FROM t_conta WHERE n=CASE meio WHEN '01' THEN 3 ELSE 1 END)) ELSE '{}' END,
  lower(nome || ' ' || ((SELECT b FROM base WHERE resource='formas-pagamento') + n)) FROM t_forma;

-- ===== pessoas =====
CREATE TEMP TABLE t_pessoa AS
SELECT g AS n, gen_random_uuid() AS id,
  CASE WHEN g <= (:pessoas * 0.8)::int THEN 'cliente' WHEN g <= (:pessoas * 0.93)::int THEN 'fornecedor' WHEN g <= (:pessoas * 0.93)::int + 20 THEN 'vendedor' ELSE 'transportadora' END AS papel,
  random() < 0.3 AS pj
FROM generate_series(1, :pessoas) g;
ALTER TABLE t_pessoa ADD COLUMN nome text, ADD COLUMN doc text, ADD COLUMN code int;
UPDATE t_pessoa SET
  nome = CASE WHEN pj THEN pg_temp.pick(ARRAY['Alfa','Beta','Delta','Omega','Nova','Prime','Sol','Lua','Atlas','Vale','Horizonte','Central','Brasil','Sul','Norte','Pioneira','Real','Master','Uniao','Forte']) || ' ' ||
      pg_temp.pick(ARRAY['Comercio','Distribuidora','Servicos','Industria','Atacado','Varejo','Logistica','Tecnologia','Materiais','Alimentos']) || ' ' || pg_temp.pick(ARRAY['Ltda','ME','EIRELI','S/A','EPP'])
    ELSE pg_temp.pick(ARRAY['Ana','Bruno','Carlos','Daniela','Eduardo','Fernanda','Gustavo','Helena','Igor','Julia','Kleber','Larissa','Marcos','Natalia','Otavio','Paula','Rafael','Sandra','Thiago','Vanessa','Wagner','Camila','Diego','Elaine','Felipe'])
      || ' ' || pg_temp.pick(ARRAY['Silva','Souza','Oliveira','Santos','Pereira','Costa','Rodrigues','Almeida','Nascimento','Lima','Araujo','Fernandes','Carvalho','Gomes','Martins','Rocha','Ribeiro','Alves','Monteiro','Barbosa']) || ' ' ||
      pg_temp.pick(ARRAY['Silva','Souza','Oliveira','Santos','Pereira','Costa','Rodrigues','Almeida','Lima','Dias']) END,
  doc = CASE WHEN pj THEN pg_temp.cnpj(n) ELSE pg_temp.cpf(n) END,
  code = (SELECT b FROM base WHERE resource='pessoas') + n;
INSERT INTO erp_records (id, tenant_id, resource, code, data, search)
SELECT id, (SELECT tid FROM cfg), 'pessoas', code,
  jsonb_build_object('nome', nome, 'documento', doc, 'tipo_pessoa', CASE WHEN pj THEN 'J' ELSE 'F' END, 'ie_indicador', '9', 'rotulos', jsonb_build_array(papel), 'ativo', true,
    'email', lower(replace(split_part(nome, ' ', 1), ' ', '')) || n || '@exemplo.com.br', 'telefone', '119' || lpad((10000000 + n * 37 % 89999999)::text, 8, '0'),
    'logradouro', 'Rua ' || pg_temp.pick(ARRAY['das Flores','Sete de Setembro','XV de Novembro','Augusta','das Palmeiras','Brasil']), 'numero', ((n * 13) % 2000 + 1)::text, 'bairro', pg_temp.pick(ARRAY['Centro','Jardim America','Vila Nova','Industrial']),
    'cidade', 'Sao Paulo', 'uf', 'SP', 'cep', '01001000', 'codigo_ibge', '3550308', '_seed', true)
  || CASE WHEN pj THEN jsonb_build_object('razao_social', nome) ELSE '{}' END,
  lower(nome || ' ' || nome || ' ' || doc || ' ' || code) FROM t_pessoa;
INSERT INTO erp_unique_keys (tenant_id, resource, field, value, record_id) SELECT (SELECT tid FROM cfg), 'pessoas', 'documento', doc, id FROM t_pessoa;

-- ===== produtos =====
CREATE TEMP TABLE t_prod AS SELECT g AS n, gen_random_uuid() id, round((5 + random() * 495)::numeric, 2) AS custo, (30 + floor(random() * 120))::int AS markup, (random() < 0.2) AS tem_min FROM generate_series(1, :produtos) g;
ALTER TABLE t_prod ADD COLUMN nome text, ADD COLUMN sku text, ADD COLUMN venda numeric, ADD COLUMN code int;
UPDATE t_prod SET sku = 'SKU-' || lpad(n::text, 6, '0'), code = (SELECT b FROM base WHERE resource='produtos') + n,
  nome = pg_temp.pick(ARRAY['Parafuso','Tinta','Cabo','Luva','Fita','Cola','Lampada','Torneira','Tubo','Registro','Disjuntor','Tomada','Interruptor','Broca','Serra','Martelo','Chave','Alicate','Trena','Mangueira','Detergente','Sabao','Papel','Caneta','Caderno','Cafe','Acucar','Farinha','Oleo','Arroz'])
    || ' ' || pg_temp.pick(ARRAY['Premium','Standard','Pro','Eco','Plus','Max','Basico','Industrial','Residencial','Super']) || ' ' || pg_temp.pick(ARRAY['P','M','G','500ml','1L','5kg','10m','220V','110V','Grande']) || ' ' || n;
UPDATE t_prod SET venda = round(custo * (1 + markup / 100.0), 2);
INSERT INTO erp_records (id, tenant_id, resource, code, data, search)
SELECT id, (SELECT tid FROM cfg), 'produtos', code,
  jsonb_build_object('nome', nome, 'sku', lower(sku), 'tipo', 'produto', 'ativo', true, 'markup', markup, 'origem', '0', 'kit_itens', '[]'::jsonb, 'unidade_id', (SELECT id FROM erp_records WHERE tenant_id=(SELECT tid FROM cfg) AND resource='unidades-medida' AND deleted_at IS NULL ORDER BY code LIMIT 1),
    'preco_custo', custo, 'preco_venda', venda, 'controla_estoque', true, 'ncm', '39269090', 'estoque_minimo', CASE WHEN tem_min THEN 50 ELSE 0 END, '_seed', true),
  lower(nome || ' ' || sku || ' ' || code) FROM t_prod;
INSERT INTO erp_unique_keys (tenant_id, resource, field, value, record_id) SELECT (SELECT tid FROM cfg), 'produtos', 'sku', lower(sku), id FROM t_prod;

-- referências numeradas para sorteios rápidos
CREATE TEMP TABLE r_cli AS SELECT row_number() OVER () rn, id FROM t_pessoa WHERE papel = 'cliente';
CREATE TEMP TABLE r_for AS SELECT row_number() OVER () rn, id FROM t_pessoa WHERE papel = 'fornecedor';
CREATE TEMP TABLE r_ven AS SELECT row_number() OVER () rn, id FROM t_pessoa WHERE papel = 'vendedor';
CREATE TEMP TABLE r_prod AS SELECT n AS rn, id, venda, custo FROM t_prod;
CREATE INDEX ON r_cli (rn); CREATE INDEX ON r_for (rn); CREATE INDEX ON r_ven (rn); CREATE INDEX ON r_prod (rn);
CREATE TEMP TABLE cnt AS SELECT (SELECT count(*) FROM r_cli) cli, (SELECT count(*) FROM r_for) forn, (SELECT count(*) FROM r_ven) ven, (SELECT count(*) FROM r_prod) prod;

-- ===== estoque inicial (compra de abertura há 2 anos, em cada depósito) =====
CREATE TEMP TABLE t_mov (id uuid DEFAULT gen_random_uuid(), data jsonb, doc text);
INSERT INTO t_mov (data, doc)
SELECT jsonb_build_object('data', (current_date - 760)::text, 'tipo', 'entrada', 'origem', 'estoque_inicial', 'documento', 'EST-INI', 'produto_id', p.id, 'quantidade', 800, 'qtd_assinada', 800, 'deposito_id', d.id, 'custo_unitario', p.custo, '_seed', true), 'est-ini'
FROM r_prod p CROSS JOIN t_dep d;

-- ===== vendas =====
CREATE TEMP TABLE s_venda AS
SELECT g AS n, gen_random_uuid() id, (current_date - floor(random() * 730)::int) AS dt,
  1 + floor(random() * 4)::int AS fp, 1 + floor(random() * 3)::int AS dep, 1 + floor(random() * (SELECT cli FROM cnt))::int AS cli, 1 + floor(random() * (SELECT ven FROM cnt))::int AS ven,
  1 + floor(random() * 5)::int AS k, random() AS r
FROM generate_series(1, :vendas) g;
ALTER TABLE s_venda ADD COLUMN status text, ADD COLUMN tipo text, ADD COLUMN code int;
UPDATE s_venda SET code = (SELECT b FROM base WHERE resource='vendas') + n,
  tipo = CASE WHEN r < 0.05 THEN 'orcamento' ELSE 'pedido' END,
  status = CASE WHEN r < 0.05 THEN 'aberto' WHEN r < 0.12 THEN 'aberto' WHEN r < 0.17 THEN 'cancelado' ELSE 'faturado' END;
CREATE TEMP TABLE s_item AS
SELECT v.id vid, v.n vn, i AS pos, 1 + floor(random() * (SELECT prod FROM cnt))::int AS prn, 1 + floor(random() * 12)::int AS qtd
FROM s_venda v CROSS JOIN LATERAL generate_series(1, v.k) i;
ALTER TABLE s_item ADD COLUMN pid uuid, ADD COLUMN preco numeric, ADD COLUMN tot numeric;
UPDATE s_item s SET pid = p.id, preco = p.venda, tot = round(s.qtd * p.venda, 2) FROM r_prod p WHERE p.rn = s.prn;
CREATE TEMP TABLE s_tot AS
SELECT vid, jsonb_agg(jsonb_build_object('produto_id', pid, 'quantidade', qtd, 'preco_unitario', preco, 'desconto_pct', 0, 'total', tot) ORDER BY pos) itens, sum(tot) sub FROM s_item GROUP BY vid;
CREATE INDEX ON s_tot (vid);

CREATE TEMP TABLE s_out AS
SELECT v.*, t.itens, t.sub, c.id cliente_id, vv.id vendedor_id, (SELECT id FROM t_dep WHERE n = v.dep) dep_id, (SELECT id FROM t_forma WHERE n = v.fp) forma_id
FROM s_venda v JOIN s_tot t ON t.vid = v.id JOIN r_cli c ON c.rn = v.cli JOIN r_ven vv ON vv.rn = v.ven;
CREATE INDEX ON s_out (id);

-- movimentos de saída (1 por produto/venda) das vendas faturadas
CREATE TEMP TABLE s_movv AS
SELECT gen_random_uuid() mid, o.id vid, i.pid, sum(i.qtd) q, o.dt, o.code, o.dep_id
FROM s_out o JOIN s_item i ON i.vid = o.id WHERE o.status = 'faturado' GROUP BY o.id, i.pid, o.dt, o.code, o.dep_id;
INSERT INTO t_mov (id, data, doc)
SELECT mid, jsonb_build_object('data', dt::text, 'tipo', 'saida', 'origem', 'venda', 'documento', 'PED-' || code, 'produto_id', pid, 'quantidade', q, 'qtd_assinada', -q, 'deposito_id', dep_id, '_seed', true), 'ped-' || code FROM s_movv;

-- lançamentos (parcelas) das vendas faturadas
CREATE TEMP TABLE s_lanc AS
SELECT gen_random_uuid() lid, o.id vid, o.code, o.cliente_id, o.forma_id, o.sub, o.dt, p AS parcela,
  CASE WHEN o.fp = 3 THEN 3 WHEN o.r < 0.3 THEN 2 ELSE 1 END AS parcelas, o.fp
FROM s_out o CROSS JOIN LATERAL generate_series(1, CASE WHEN o.fp = 3 THEN 3 WHEN o.r < 0.3 THEN 2 ELSE 1 END) p WHERE o.status = 'faturado';
ALTER TABLE s_lanc ADD COLUMN valor numeric, ADD COLUMN venc date, ADD COLUMN pago boolean, ADD COLUMN conta uuid;
UPDATE s_lanc SET valor = round(sub / parcelas, 2) + CASE WHEN parcela = parcelas THEN sub - round(sub / parcelas, 2) * parcelas ELSE 0 END,
  venc = dt + CASE WHEN fp IN (1, 2) THEN 0 ELSE (parcela * 30) END;
UPDATE s_lanc SET pago = (venc <= current_date - 2 AND random() < 0.93) OR fp IN (1, 2),
  conta = (SELECT id FROM t_conta WHERE n = CASE WHEN fp = 1 THEN 3 WHEN fp = 2 THEN 1 ELSE 2 END);

CREATE TEMP TABLE t_lanc (id uuid, data jsonb, doc text);
INSERT INTO t_lanc
SELECT lid, jsonb_build_object('tipo', 'receita', 'valor', valor, 'origem', 'venda', 'origem_id', vid, 'pessoa_id', cliente_id, 'forma_pagamento_id', forma_id, 'descricao', 'PED ' || code || CASE WHEN parcelas > 1 THEN ' ' || parcela || '/' || parcelas ELSE '' END,
  'documento', 'PED-' || code, 'vencimento', venc::text, 'data_lancamento', dt::text, 'conciliado', false, 'parcela_num', parcela, 'parcela_total', parcelas,
  'situacao', CASE WHEN pago THEN 'pago' ELSE 'pendente' END, '_seed', true)
  || CASE WHEN pago THEN jsonb_build_object('valor_pago', valor, 'data_quitacao', LEAST(venc, current_date)::text, 'conta_id', conta) ELSE '{}' END, 'ped-' || code
FROM s_lanc;

CREATE TEMP TABLE a_mov AS SELECT vid, jsonb_agg(mid) ids FROM s_movv GROUP BY vid;
CREATE TEMP TABLE a_lanc AS SELECT vid, jsonb_agg(lid) ids FROM s_lanc GROUP BY vid;
INSERT INTO erp_records (id, tenant_id, resource, code, data, search, created_at)
SELECT o.id, (SELECT tid FROM cfg), 'vendas', o.code,
  jsonb_build_object('tipo_doc', o.tipo, 'status', o.status, 'data', o.dt::text, 'cliente_id', o.cliente_id, 'vendedor_id', o.vendedor_id, 'deposito_id', o.dep_id, 'forma_pagamento_id', o.forma_id, 'itens', o.itens,
    'subtotal', o.sub, 'total', o.sub, 'frete', 0, 'desconto_pct', 0, 'outras_despesas', 0, 'origem', 'venda_direta', '_seed', true)
  || CASE WHEN o.status = 'faturado' THEN jsonb_build_object('data_faturamento', o.dt::text, 'movimento_ids', COALESCE(m.ids, '[]'::jsonb), 'lancamento_ids', COALESCE(l.ids, '[]'::jsonb)) ELSE '{}' END,
  o.code::text, o.dt::timestamp + interval '10 hours' + (random() * interval '8 hours')
FROM s_out o LEFT JOIN a_mov m ON m.vid = o.id LEFT JOIN a_lanc l ON l.vid = o.id;

-- ===== despesas (contas a pagar) =====
INSERT INTO t_lanc
SELECT gen_random_uuid(), jsonb_build_object('tipo', 'despesa', 'valor', d.v, 'origem', 'manual', 'pessoa_id', f.id, 'forma_pagamento_id', (SELECT id FROM t_forma WHERE n = 4),
  'descricao', d.descr, 'documento', 'NF-' || (100000 + d.g), 'vencimento', d.venc::text, 'data_lancamento', (d.venc - 20)::text, 'conciliado', false, 'parcela_num', 1, 'parcela_total', 1,
  'situacao', CASE WHEN x.pago THEN 'pago' ELSE 'pendente' END, '_seed', true)
  || CASE WHEN x.pago THEN jsonb_build_object('valor_pago', d.v, 'data_quitacao', d.venc::text, 'conta_id', (SELECT id FROM t_conta WHERE n = 1)) ELSE '{}' END, lower(d.descr)
FROM (SELECT g, round((50 + random() * 8000)::numeric, 2) v, (current_date - 700 + floor(random() * 760)::int) venc, 1 + floor(random() * (SELECT forn FROM cnt))::int fr,
        pg_temp.pick(ARRAY['Aluguel','Energia eletrica','Internet','Fornecedor mercadorias','Frete','Manutencao','Marketing','Contabilidade','Impostos','Folha de pagamento','Seguro','Material de escritorio']) descr
      FROM generate_series(1, :despesas) g) d
JOIN r_for f ON f.rn = d.fr
CROSS JOIN LATERAL (SELECT (d.venc <= current_date - 1 AND random() < 0.95) AS pago) x;

-- ===== notas de entrada + estoque + contas a pagar =====
CREATE TEMP TABLE s_nota AS
SELECT g n, gen_random_uuid() id, (current_date - floor(random() * 700)::int) dt, 1 + floor(random() * (SELECT forn FROM cnt))::int fr, 1 + floor(random() * 3)::int dep, 1 + floor(random() * 5)::int k
FROM generate_series(1, :notas) g;
CREATE TEMP TABLE s_nitem AS
SELECT s.id nid, i pos, 1 + floor(random() * (SELECT prod FROM cnt))::int prn, (10 + floor(random() * 200))::int qtd FROM s_nota s CROSS JOIN LATERAL generate_series(1, s.k) i;
ALTER TABLE s_nitem ADD COLUMN pid uuid, ADD COLUMN preco numeric, ADD COLUMN tot numeric;
UPDATE s_nitem s SET pid = p.id, preco = p.custo, tot = round(s.qtd * p.custo, 2) FROM r_prod p WHERE p.rn = s.prn;
CREATE TEMP TABLE s_nt AS SELECT nid, jsonb_agg(jsonb_build_object('produto_id', pid, 'quantidade', qtd, 'preco_unitario', preco, 'total', tot) ORDER BY pos) itens, sum(tot) sub FROM s_nitem GROUP BY nid;
CREATE TEMP TABLE s_nout AS SELECT n.*, t.itens, t.sub, f.id forn_id, (SELECT id FROM t_dep WHERE t_dep.n = n.dep) dep_id, (SELECT b FROM base WHERE resource='notas-entrada') + n.n AS code FROM s_nota n JOIN s_nt t ON t.nid = n.id JOIN r_for f ON f.rn = n.fr;
CREATE TEMP TABLE s_nmov AS SELECT gen_random_uuid() mid, o.id nid, i.pid, sum(i.qtd) q, avg(i.preco) pr, o.dt, o.code, o.dep_id FROM s_nout o JOIN s_nitem i ON i.nid = o.id GROUP BY o.id, i.pid, o.dt, o.code, o.dep_id;
INSERT INTO t_mov (id, data, doc) SELECT mid, jsonb_build_object('data', dt::text, 'tipo', 'entrada', 'origem', 'compra', 'documento', 'NE-' || code, 'produto_id', pid, 'quantidade', q, 'qtd_assinada', q, 'deposito_id', dep_id, 'custo_unitario', round(pr, 2), '_seed', true), 'ne-' || code FROM s_nmov;
CREATE TEMP TABLE s_nlanc AS SELECT gen_random_uuid() lid, o.id nid, o.code, o.forn_id, o.sub, o.dt, (o.dt + 30) venc, ((o.dt + 30) <= current_date - 1) pago FROM s_nout o;
INSERT INTO t_lanc SELECT lid, jsonb_build_object('tipo', 'despesa', 'valor', sub, 'origem', 'compra', 'origem_id', nid, 'pessoa_id', forn_id, 'forma_pagamento_id', (SELECT id FROM t_forma WHERE n = 4),
  'descricao', 'NE ' || code, 'documento', 'NE-' || code, 'vencimento', venc::text, 'data_lancamento', dt::text, 'conciliado', false, 'parcela_num', 1, 'parcela_total', 1, 'situacao', CASE WHEN pago THEN 'pago' ELSE 'pendente' END, '_seed', true)
  || CASE WHEN pago THEN jsonb_build_object('valor_pago', sub, 'data_quitacao', venc::text, 'conta_id', (SELECT id FROM t_conta WHERE n = 1)) ELSE '{}' END, 'ne-' || code FROM s_nlanc;
CREATE TEMP TABLE a_nmov AS SELECT nid, jsonb_agg(mid) ids FROM s_nmov GROUP BY nid;
CREATE TEMP TABLE a_nlanc AS SELECT nid, jsonb_agg(lid) ids FROM s_nlanc GROUP BY nid;
INSERT INTO erp_records (id, tenant_id, resource, code, data, search, created_at)
SELECT o.id, (SELECT tid FROM cfg), 'notas-entrada', o.code,
  jsonb_build_object('numero', o.code::text, 'status', 'lancada', 'fornecedor_id', o.forn_id, 'deposito_id', o.dep_id, 'data_emissao', o.dt::text, 'data_entrada', o.dt::text, 'itens', o.itens, 'frete', 0, 'desconto_pct', 0, 'outras_despesas', 0, 'total', o.sub,
    'movimento_ids', m.ids, 'lancamento_ids', l.ids, '_seed', true),
  o.code::text, o.dt::timestamp + interval '9 hours'
FROM s_nout o JOIN a_nmov m ON m.nid = o.id JOIN a_nlanc l ON l.nid = o.id;

-- ===== grava movimentações e lançamentos =====
INSERT INTO erp_records (id, tenant_id, resource, code, data, search, created_at)
SELECT id, (SELECT tid FROM cfg), 'movimentacoes', (SELECT b FROM base WHERE resource='movimentacoes') + row_number() OVER (ORDER BY (data->>'data'), id), data, doc || ' ' || ((SELECT b FROM base WHERE resource='movimentacoes') + row_number() OVER (ORDER BY (data->>'data'), id)), (data->>'data')::timestamp + interval '12 hours' FROM t_mov;
INSERT INTO erp_records (id, tenant_id, resource, code, data, search, created_at)
SELECT id, (SELECT tid FROM cfg), 'lancamentos', (SELECT b FROM base WHERE resource='lancamentos') + row_number() OVER (ORDER BY (data->>'data_lancamento'), id), data, doc || ' ' || ((SELECT b FROM base WHERE resource='lancamentos') + row_number() OVER (ORDER BY (data->>'data_lancamento'), id)), (data->>'data_lancamento')::timestamp + interval '11 hours' FROM t_lanc;

-- sequências de código
INSERT INTO erp_sequences (tenant_id, resource, last)
SELECT (SELECT tid FROM cfg), resource, (SELECT max(code) FROM erp_records e WHERE e.tenant_id = (SELECT tid FROM cfg) AND e.resource = b.resource) FROM base b
ON CONFLICT (tenant_id, resource) DO UPDATE SET last = GREATEST(erp_sequences.last, EXCLUDED.last);

COMMIT;
ANALYZE erp_records; ANALYZE erp_unique_keys;
SELECT resource, count(*) FROM erp_records WHERE data->>'_seed' = 'true' GROUP BY 1 ORDER BY 2 DESC;
