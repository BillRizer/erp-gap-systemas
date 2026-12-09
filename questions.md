# Decisões (respondidas em 2026-12-05)
1. Front: manter Next.js e portar UI do protótipo — **RESOLVIDA (sim)**
2. Admin global = configura a plataforma, cria empresas, adiciona usuários e define o admin da empresa. Admin da empresa = gerencia toda a empresa e suas configurações — **RESOLVIDA**
3. Um único admin por empresa (por ora) — **RESOLVIDA** (índice único no banco)
4. Admin global adiciona/remove módulos (features) por empresa — **RESOLVIDA**
5. Sem importação de dados do SIGE por enquanto — **RESOLVIDA**
6. Certificado A1 por empresa, como no SIGE original; só NF-e primeiro — **RESOLVIDA**
8. Fiscal: não validar contra o SIGE agora; implementar o que for correto pela legislação e refatorar depois com testes detalhados — **RESOLVIDA**
9. Bancos de boleto: indefinido; **proibido gerar boletos no SIGE** — **ABERTA (banco)**
10. Marketplaces prioritários: Shopee e TikTok Shop — **RESOLVIDA**
11. Correios/SIGEP: não precisa agora — **RESOLVIDA**
12. SIGE: leitura via Chrome permitida (nunca emitir nota/cupom/boleto) — **RESOLVIDA**
13. Apenas pt-BR / BRL — **RESOLVIDA**

# Dúvidas em aberto
- Fiscal (NF-e): endpoints SEFAZ de UFs próprias além de SP/MG/RS/PR (AM, BA, GO, MS, MT, PE) não configurados; sem consulta de protocolo — se a resposta da SEFAZ se perder após autorização, a nota fica "processando" até falhar e pode exigir conferência manual (risco de duplicidade 204). Validar em homologação com certificado de teste.
- Fiscal: assinatura usa RSA-SHA1 (exigido pelo leiaute 4.00); TLS da SEFAZ depende da cadeia ICP-Brasil estar no trust store do container do worker.
- Cálculo de impostos usa o grupo tributário (CST/alíquotas fixas); sem ST, FCP, IPI, DIFAL — refinar depois com testes.
- Credenciais Shopee/TikTok: precisamos de app key/secret de sandbox quando chegarmos nos adaptadores.
- (nenhuma nova) Banco/CNAB para boletos (item 9).
- Teste preexistente quebrado: `admin-users.service.spec.ts` ("should invalidate the cache when tenant changes") — mock sem `findTenantById`. Não relacionado ao roadmap.
