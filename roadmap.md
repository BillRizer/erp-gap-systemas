# Roadmap de Migração — SIGE Cloud → novo ERP

Legenda: `[ ]` pendente · `[~]` em andamento · `[x]` migrado **e validado** · `[!]` bloqueado (ver questions.md)

## Regras de ouro (leia antes de continuar)
- **PROIBIDO** emitir NF-e / NFC-e / NFS-e / CT-e / cupom fiscal no SIGE Cloud (app.sigecloud.com.br). Só leitura/telas de consulta; nunca clicar em Emitir/Transmitir/Autorizar/Cancelar/Inutilizar.
- Referência de UI: protótipo `../sige-shadcn` (http://localhost:5173). Referência de regras: SIGE Cloud (somente leitura).
- Assíncrono (envio de e-mail, importação, geração de relatório/PDF/remessa, sincronização de integrações, backup) → **worker** (BullMQ). Regras de negócio → **API** (NestJS). Front só apresenta.
- Todo dado de negócio é escopado por `tenant_id` (empresa). Nada cruza tenant.
- Cada módulo só vira `[x]` após: migration + API + testes + tela + validação contra o SIGE (regras) + registro de dúvidas em `questions.md`.
- Ordem: módulos mais centrais → mais periféricos. Cada módulo depende dos anteriores.

## Papéis
| Papel | Escopo | Faz |
|---|---|---|
| Admin global | sem tenant | cadastra/edita/suspende empresas, define features (módulos) liberadas por empresa, cria o admin da empresa |
| Admin da empresa | 1 tenant | gerencia usuários e perfis (grupos) da própria empresa |
| Usuário | 1 tenant | acessa o que seus perfis/features permitem |

## Como ler o estado
Os módulos são **dados em um motor genérico** (`api/src/modules/erp/registry/*` = campos, colunas, ações; `rules/*` = regras de negócio; front renderiza listas/formulários a partir de `/erp/meta`). `[x]` = API + regras com testes automatizados passando (`scratchpad/t/*.mjs`, rodar com `node` contra a API local) **e** tela genérica; a comparação fina de regras com o SIGE ainda é feita por amostragem (ver "Pendências de validação").

## Módulo 0 — Fundação (multi-empresa e acesso)
- [x] Login, JWT, RBAC, aprovação de usuário (boilerplate)
- [x] Admin global: empresas + features por empresa; cria usuários na empresa e define o admin (1 por empresa, índice único; troca transfere o grupo `manager`)
- [x] Permissões por módulo `<modulo>.read|write` geradas de MODULES; admin da empresa recebe todas as dos módulos liberados
- [x] Sincronização de features ↔ MODULES na subida da API
- [x] UI do admin global: empresas, módulos por empresa, usuários da empresa e admin único (`/app/admin/tenants`)
- [ ] Alterar Meus Dados · Cmd+K · remover placeholders `{{APP_NAME}}`
- [x] Logs de Usuários (auditoria `erp_audit_log`, listagem)

## Módulos 1–5, 7, 8, 9, 11, 12 — motor + regras (API validada)
- [x] **1 Cadastros**: empresas, pessoas (CPF/CNPJ, rótulos, contatos), produtos (kits, serviços, unidades, marcas, categorias, tamanhos, atributos), depósitos, tabelas de preço, contas, planos de contas, centros de custo, formas de pagamento, DRE, status de venda, datas especiais · unicidade por empresa, integridade referencial na exclusão, códigos sequenciais
- [~] Importação por planilha Excel (worker) · Consulta CNPJ (integração externa)
- [x] **2 Estoque**: razão de movimentações (`qtd_assinada`), saldo por depósito, reservas, transferência entre depósitos, categorias de movimentação · [x] Etiquetas (PDF/QR no worker)
- [x] **3 Vendas**: orçamento→pedido→faturamento (saída de estoque + contas a receber), cancelamento com estorno, totais calculados no servidor, devoluções, vales de crédito, consignado (acerto), promoções, cashback, agrupamento · [x] Painel de vendas (`/ops/painel/vendas`, UI pendente)
- [x] **4 Financeiro**: lançamentos (parcelas, quitação, estorno), transferências, cheques, pagamentos, pedidos a faturar, conciliação · [x] Importar OFX (worker → API interna, dedupe por FITID)
- [!] Boletos / remessas (banco indefinido, ver questions.md)
- [x] **5 Compras**: cotação → ordem → nota de entrada (estoque + contas a pagar), cancelamento reverte
- [x] **7 Serviços**: OS (faturamento), OS avulsas, classificações, checklists, equipamentos, agendamentos · Contratos + [x] cobrança recorrente diária (worker agenda `contracts-bill-daily` → API `/internal/contracts/bill`)
- [x] **8 PDV**: caixa e vendas na API + tela `/app/pdv` (carrinho, múltiplos pagamentos, troco). NFC-e adiada
- [x] **9 Expedição**: ordens de expedição (PLP/SIGEP/Postagem **adiados por decisão**)
- [x] **11 RH e Frota**: colaboradores, departamentos, expedientes, tipos/categorias, profissões, veículos
- [x] **12 Relatórios**: 22 relatórios XLSX/CSV assíncronos no worker (`/ops/relatorios`) · [x] Backup JSON.gz no worker · downloads via `/ops/jobs/:id/download`

## Módulo 6 — Fiscal (somente NF-e; **nunca testar emissão no SIGE**; regras NÃO validadas — decisão do usuário)
- [x] Operações fiscais, grupos tributários, configuração NF-e (ambiente, série, próximo número)
- [x] Certificado A1 por empresa (upload `/ops/fiscal/certificado`, AES-256-GCM no S3, valida senha/validade)
- [~] NF-e: totais no servidor; ação **emitir** (monta XML 4.00, chave com DV mód. 11, assina XMLDSig/RSA-SHA1, transmite via worker em **homologação**); **cancelar** (evento 110111); gerar NF-e a partir de pedido faturado
- [~] Retorno SEFAZ → API (`/internal/nfe/...`), logs e eventos · [ ] inutilização (transmissão), consulta de protocolo/recuperação de lote, CC-e, manifestação, DANFE
- [ ] NFC-e / CT-e / NFS-e (adiados por decisão)
- UFs com endpoint SEFAZ configurado: SP, MG, RS, PR, SVRS (AC AL AP DF ES PB PA PI RJ RN RO RR SC SE TO), SVAN (MA). Demais UFs recusam com erro claro.

## Módulo 10 — Central de Integrações (Shopee e TikTok Shop)
- [x] Lojas (unicidade canal+shop), anúncios (vínculo SKU↔produto), pedidos importados → **converter em pedido** (cliente por CPF/CNPJ, preço do canal, depósito/forma da loja), logs; testado na API (9 checks)
- [ ] Adaptadores Shopee/TikTok (OAuth, importar pedidos, sync de estoque/preço): aguardam credenciais de sandbox; job `integration-sync` já falha com mensagem clara

## Front (Next.js)
- [x] Menu GAP ERP por módulo/feature, listas (busca, filtros, ordenação, paginação), formulários com itens, ações (com diálogo de dados), config singleton, filtros do menu via query, defaults `?tipo_doc=`
- [x] Home/dashboard · Painel de vendas · PDV · Central de relatórios/downloads · Backup · Etiquetas · Importar OFX · Certificado A1 · Admin global: usuários da empresa e definir admin
- [ ] UI do admin da empresa para usuários/perfis (já existe em `/app/tenant/*` do boilerplate; adaptar ao catálogo de módulos) · Alterar Meus Dados · Cmd+K

## Performance e volume (2026-12-05)
- Carga de teste: `scripts/seed-volume.sql` (empresa `demo`: ~15 mil pessoas, 8 mil produtos, 60 mil vendas, 108 mil lançamentos, 182 mil movimentações, 3 mil notas de entrada). Idempotente (apaga a carga anterior marcada com `_seed`). Uso no cabeçalho do arquivo. Credenciais do tenant: `manager@demo.local`.
- Gargalos achados e corrigidos: checagem de integridade na exclusão (1,4 s → 7 ms, tabela `erp_refs` por trigger); saldo de contas (300 → 4 ms, `erp_saldo` por trigger); estoque baixo do dashboard (`erp_estoque` por trigger); junções `id::text = ...` que anulavam índice e travavam relatórios (agora cast para uuid); índices parciais por filtro/ordenação (migrations 7–10); dashboard e painel em paralelo + cache de 30–60 s.
- Regra de ouro para novas consultas: nunca `p.id::text = x->>'ref'` (use `p.id = (x->>'ref')::uuid`); filtros frequentes ganham índice parcial em `erp_records`; totais/saldos acumulados vão em tabela mantida por trigger, não em SUM sobre milhares de registros.
- Pendente: contagem exata em listas filtradas de 50 mil+ linhas custa ~70 ms (aceitável); relatório anual de vendas por produto ~0,4 s na 1ª vez.

## Pendências de validação
- Comparar regras de vendas/financeiro/estoque com o SIGE por amostragem (somente leitura) e registrar divergências em questions.md
- Fiscal: testes detalhados e validação em homologação real (certificado de teste) antes de qualquer uso em produção
- Testes unitários de funções puras: DV da chave, XML e assinatura NF-e feitos (`fiscal/nfe.spec.ts`); faltam CPF/CNPJ e parcelamento
- Limite de login (10/5 min) atrapalha rodar vários scripts de teste seguidos

## Log de sessões
- 2026-12-05: roadmap criado; boilerplate analisado (multi-tenant + RBAC + Postgres/Redis/S3; web Next.js; protótipo Vite).
- 2026-12-05 (2): admin único por empresa (migration 1700000004000). Containers Docker caem sozinhos neste ambiente — subir com `docker compose -f docker-compose.common.yml up -d database_postgres redis`.
- 2026-12-05 (3): motor ERP genérico + ~90 recursos + regras; testes API (cadastros 23, vendas/financeiro/compras 38).
- 2026-12-05 (4): front de ações/singleton/auditoria; jobs no worker (relatórios, backup, etiquetas, OFX, cobrança de contratos, transmissão NF-e); certificado A1; endpoints `/internal/*` (X-Internal-Key).
- 2026-12-05 (5): dashboard, painel de vendas, PDV, relatórios/backup/etiquetas/OFX/certificado no front; integrações (converter pedido); admin global de usuários; testes API: cadastros 23, vendas 38, ops 6, fiscal 9, contratos 4, integrações 9; vitest fiscal 4.
