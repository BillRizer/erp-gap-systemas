---
name: PPCT Gap Fix Plan
overview: Comprehensive audit of the PPCT implementation revealing that the API and Worker backends are fully implemented (all controllers, services, processors across all 5 phases), but the Web frontend is critically incomplete -- only 3 pages exist out of ~12+ required. This plan addresses all missing pages, navigation, API client functions, types, and two public portal pages.
todos:
  - id: types-api-keys
    content: Completar types.ts, api.ts e keys.ts com todas as interfaces, funcoes e query keys faltantes para employees, templates, rounds, objections, TQA, compliance, conversations e audit
    status: pending
  - id: fix-nav
    content: Corrigir PpctCompanyNav para incluir todos os links (Colaboradores, Questionarios, Rodadas, Ressalvas, TQAs, Compliance, Conversas) e corrigir destino do link 'Abrir' na home
    status: pending
  - id: employees-page
    content: Criar pagina /app/ppct/[companyId]/employees com tabela, CRUD e import XLSX
    status: pending
  - id: compliance-page
    content: Criar pagina /app/ppct/[companyId]/compliance com dashboard de scores e alertas
    status: pending
  - id: rounds-page
    content: Criar pagina /app/ppct/[companyId]/rounds com lista, criacao e disparo de rodadas
    status: pending
  - id: templates-page
    content: Criar pagina /app/ppct/[companyId]/templates com CRUD de templates e perguntas
    status: pending
  - id: objections-page
    content: Criar pagina /app/ppct/[companyId]/objections com lista, detalhes e triagem de ressalvas
    status: pending
  - id: tqas-page
    content: Criar pagina /app/ppct/[companyId]/tqas com lista, geracao, aprovacao, assinatura e download de TQAs
    status: pending
  - id: conversations-page
    content: Criar pagina /app/ppct/[companyId]/conversations com lista e CRUD de conversas agendadas
    status: pending
  - id: audit-page
    content: Criar pagina /app/ppct/audit-logs com tabela paginada de logs de auditoria
    status: pending
  - id: portal-page
    content: Criar pagina publica /ppct/portal/[token] para colaborador responder questionario via magic link
    status: pending
  - id: tqa-sign-page
    content: Criar pagina publica /ppct/portal/tqa/[signToken] para colaborador assinar TQA
    status: pending
  - id: verify-page
    content: Criar pagina publica /ppct/verify/[token] para verificacao de autenticidade do TQA via QR code
    status: pending
isProject: false
---

# Plano de Correcao -- PPCT (Lacunas e Problemas)

## Diagnostico Geral

**API (backend):** Completa. Todos os controllers, services, repositories e DTOs das 5 fases estao implementados.

**Worker:** Completo. Todos os 6 processors (`questionnaire`, `import`, `tqa`, `compliance`, `notification`, `reports`) estao funcionais com logica real.

**Web (frontend): CRITICAMENTE INCOMPLETA.** Apenas 3 paginas existem. Faltam ~10 paginas essenciais, alem de tipos, funcoes de API client e navegacao.

---

## Inventario: O Que Existe vs. O Que Falta

### API -- Rotas Existentes (OK)

| Controller | Rota base | Operacoes |
|---|---|---|
| Companies | `ppct/companies` | list, get, create, update |
| Employees | `ppct/companies/:companyId/employees` | list, get, create, update, import XLSX |
| Templates | `ppct/questionnaire-templates` | CRUD + questions CRUD |
| Rounds | `ppct/companies/:companyId/rounds` | list, get, create, dispatch |
| Objections | `ppct/companies/:companyId/objections` | list, get, update |
| TQA | `ppct/companies/:companyId/tqas` | list, listByEmployee, get, generate, downloadPdf, approve, sign (company/lawyer), revoke |
| Compliance | `ppct/companies/:companyId/compliance` | dashboard, employeeScores |
| Notifications | `ppct/notifications` | list, summary, retry |
| Reports | `ppct/companies/:companyId/reports` | analytics, listExports, requestExport, downloadExport |
| Conversations | `ppct/companies/:companyId/conversations` | list, get, create, update |
| Audit | `ppct/audit-logs` | list |
| Portal (publico) | `ppct/portal` | getSession, recordConsent, submit |
| TQA Sign (publico) | `ppct/portal/tqa` | getSession, sign |
| Verification (publico) | `ppct/verify` | verify |

### Web -- Paginas Existentes (3 de ~13)

- `/app/ppct` -- Lista de empresas-cliente + criar ([`app/app/ppct/page.tsx`](apps/apps/web/app/app/ppct/page.tsx))
- `/app/ppct/[companyId]/reports` -- Relatorios e analytics ([`app/app/ppct/[companyId]/reports/page.tsx`](apps/apps/web/app/app/ppct/[companyId]/reports/page.tsx))
- `/app/ppct/notifications` -- Central de notificacoes ([`app/app/ppct/notifications/page.tsx`](apps/apps/web/app/app/ppct/notifications/page.tsx))

### Web -- Paginas FALTANDO

```mermaid
graph TD
    PpctHome["/app/ppct<br/>Empresas (existe)"] --> CompanyLayout["/app/ppct/[companyId]<br/>Layout com nav (FALTA)"]
    CompanyLayout --> Employees["/app/ppct/[companyId]/employees<br/>Colaboradores (FALTA)"]
    CompanyLayout --> Templates["/app/ppct/[companyId]/templates<br/>Questionarios (FALTA)"]
    CompanyLayout --> Rounds["/app/ppct/[companyId]/rounds<br/>Rodadas (FALTA)"]
    CompanyLayout --> Objections["/app/ppct/[companyId]/objections<br/>Ressalvas (FALTA)"]
    CompanyLayout --> TQAs["/app/ppct/[companyId]/tqas<br/>TQAs (FALTA)"]
    CompanyLayout --> Compliance["/app/ppct/[companyId]/compliance<br/>Dashboard (FALTA)"]
    CompanyLayout --> Conversations["/app/ppct/[companyId]/conversations<br/>Conversas (FALTA)"]
    CompanyLayout --> Reports["/app/ppct/[companyId]/reports<br/>Relatorios (existe)"]
    PpctHome --> Notifications["/app/ppct/notifications<br/>Notificacoes (existe)"]
    PpctHome --> AuditLogs["/app/ppct/audit-logs<br/>Auditoria (FALTA)"]
    PortalPublic["/ppct/portal/[token]<br/>Portal Colaborador (FALTA)"] -.-> PortalPublicNote["Publico, sem auth"]
    VerifyPublic["/ppct/verify/[token]<br/>Verificacao TQA (FALTA)"] -.-> VerifyNote["Publico, sem auth"]
```

---

## Itens de Correcao

### 1. Pagina de Colaboradores (Employees) -- PRIORIDADE ALTA

**Arquivo:** `apps/apps/web/app/app/ppct/[companyId]/employees/page.tsx`

Funcionalidades necessarias:
- Tabela listando colaboradores (nome, CPF mascarado, cargo, unidade, score compliance, status)
- Dialog/formulario para criar novo colaborador (campos do [`CreateEmployeeDto`](apps/apps/api/src/ppct/employees/dto/create-employee.dto.ts))
- Dialog/formulario para editar colaborador (campos do [`UpdateEmployeeDto`](apps/apps/api/src/ppct/employees/dto/update-employee.dto.ts))
- Botao de import XLSX (upload de arquivo via `POST /ppct/companies/:companyId/employees/import`)
- Endpoints de API ja existem em [`employees.controller.ts`](apps/apps/api/src/ppct/employees/employees.controller.ts)

### 2. Pagina de Templates de Questionario

**Arquivo:** `apps/apps/web/app/app/ppct/[companyId]/templates/page.tsx`

Funcionalidades:
- Lista de templates de questionario
- Criar/editar/deletar template
- Dentro de cada template: gerenciar perguntas (CRUD)
- Endpoints em [`templates.controller.ts`](apps/apps/api/src/ppct/questionnaires/templates.controller.ts)

### 3. Pagina de Rodadas

**Arquivo:** `apps/apps/web/app/app/ppct/[companyId]/rounds/page.tsx`

Funcionalidades:
- Lista de rodadas com status (created, open, closed, completed, objection_pending)
- Criar nova rodada (selecionar template, definir data de encerramento)
- Botao "Disparar" para rodadas em status `created`
- Ver detalhes: respostas recebidas, pendentes, com ressalva
- Endpoints em [`rounds.controller.ts`](apps/apps/api/src/ppct/questionnaires/rounds.controller.ts)

### 4. Pagina de Ressalvas (Objections)

**Arquivo:** `apps/apps/web/app/app/ppct/[companyId]/objections/page.tsx`

Funcionalidades:
- Lista de ressalvas com filtros (status, prioridade, categoria)
- Detalhes da ressalva (descricao, evidencias, historico)
- Formulario de triagem/resolucao (atualizar status, analise interna, resolucao)
- Endpoints em [`objections.controller.ts`](apps/apps/api/src/ppct/objections/objections.controller.ts)

### 5. Pagina de TQAs

**Arquivo:** `apps/apps/web/app/app/ppct/[companyId]/tqas/page.tsx`

Funcionalidades:
- Lista de TQAs com status e fluxo de assinatura visual
- Botao "Gerar TQA" (formulario com employeeId, periodo, modo)
- Ver detalhes do TQA: obrigacoes, hash SHA-256, assinaturas
- Baixar PDF
- Aprovar rascunho, assinar (empresa/advogado), revogar
- Endpoints em [`tqa.controller.ts`](apps/apps/api/src/ppct/tqa/tqa.controller.ts)

### 6. Dashboard de Compliance

**Arquivo:** `apps/apps/web/app/app/ppct/[companyId]/compliance/page.tsx`

Funcionalidades:
- Cards: score medio, colaboradores abaixo do threshold, ressalvas abertas, alertas
- Tabela de scores por colaborador
- Endpoints em [`compliance.controller.ts`](apps/apps/api/src/ppct/compliance/compliance.controller.ts)

### 7. Pagina de Conversas Agendadas

**Arquivo:** `apps/apps/web/app/app/ppct/[companyId]/conversations/page.tsx`

Funcionalidades:
- Lista de conversas agendadas (data, formato, participantes)
- Criar/editar conversa (vinculacao com ressalva opcional)
- Endpoints em [`conversations.controller.ts`](apps/apps/api/src/ppct/conversations/conversations.controller.ts)

### 8. Pagina de Audit Logs

**Arquivo:** `apps/apps/web/app/app/ppct/audit-logs/page.tsx`

Funcionalidades:
- Tabela paginada de audit logs do tenant
- Colunas: data, usuario, acao, entidade, IP
- Endpoint em [`audit.controller.ts`](apps/apps/api/src/ppct/audit/audit.controller.ts)

### 9. Portal do Colaborador (Pagina Publica)

**Arquivo:** `apps/apps/web/app/ppct/portal/[token]/page.tsx`

Funcionalidades:
- Pagina publica (fora do layout `/app`)
- Tela de consentimento LGPD
- Formulario de questionario (renderizar perguntas do template, enviar respostas)
- Indicar ressalva se houver
- Endpoints em [`portal.controller.ts`](apps/apps/api/src/ppct/portal/portal.controller.ts)

### 10. Portal de Assinatura TQA (Pagina Publica)

**Arquivo:** `apps/apps/web/app/ppct/portal/tqa/[signToken]/page.tsx`

Funcionalidades:
- Pagina publica para colaborador assinar TQA
- Exibir resumo do TQA, obrigacoes
- Botao de assinatura com confirmacao
- Endpoints em [`tqa-sign.controller.ts`](apps/apps/api/src/ppct/portal/tqa-sign.controller.ts)

### 11. Pagina de Verificacao TQA (Pagina Publica)

**Arquivo:** `apps/apps/web/app/ppct/verify/[token]/page.tsx`

Funcionalidades:
- Pagina publica para verificar autenticidade de um TQA via QR code
- Exibir dados: serie, hash, status, assinaturas
- Endpoint em [`verification.controller.ts`](apps/apps/api/src/ppct/verification/verification.controller.ts)

### 12. Correcao da Navegacao (PpctCompanyNav)

**Arquivo:** [`apps/apps/web/components/ppct/ppct-company-nav.tsx`](apps/apps/web/components/ppct/ppct-company-nav.tsx)

**Problema atual:** So tem 2 links -- "Relatorios" e "Notificacoes".

**Correcao:** Adicionar todos os links faltantes:
- Colaboradores (`/app/ppct/[companyId]/employees`)
- Questionarios (`/app/ppct/[companyId]/templates`)
- Rodadas (`/app/ppct/[companyId]/rounds`)
- Ressalvas (`/app/ppct/[companyId]/objections`)
- TQAs (`/app/ppct/[companyId]/tqas`)
- Compliance (`/app/ppct/[companyId]/compliance`)
- Conversas (`/app/ppct/[companyId]/conversations`)
- Relatorios (ja existe)

### 13. Completar API Client e Types no Frontend

**Arquivos:**
- [`apps/apps/web/lib/ppct/types.ts`](apps/apps/web/lib/ppct/types.ts) -- adicionar interfaces faltantes
- [`apps/apps/web/lib/ppct/api.ts`](apps/apps/web/lib/ppct/api.ts) -- adicionar funcoes faltantes
- [`apps/apps/web/lib/ppct/keys.ts`](apps/apps/web/lib/ppct/keys.ts) -- adicionar query keys faltantes

**Types faltantes:** `PpctEmployee`, `PpctTemplate`, `PpctQuestion`, `PpctRound`, `PpctResponse`, `PpctObjection`, `PpctTqa`, `PpctTqaSignature`, `PpctConversation`, `PpctAuditLog`, `PpctComplianceDashboard`

**API functions faltantes:** todos os endpoints de employees, templates, rounds, objections, TQA, compliance, conversations, audit, portal

### 14. Link "Abrir" na Home -- Correcao de Destino

**Arquivo:** [`apps/apps/web/app/app/ppct/page.tsx`](apps/apps/web/app/app/ppct/page.tsx)

**Problema:** O link "Abrir" na lista de empresas aponta para `/app/ppct/${c.id}/reports`. Deveria apontar para a pagina principal da empresa (compliance dashboard ou employees).

---

## Resumo da API e Worker -- SEM PROBLEMAS CRITICOS

- **API:** Todos os 14 controllers estao implementados com guards corretos (`FeatureGuard`, `TenantScopeGuard`, `PermissionGuard`), audit interceptor, e DTOs de validacao.
- **Worker:** Todos os 6 processors estao implementados com logica real, rate limiting no notification processor, retry/delayed jobs no questionnaire processor, PDF generation no TQA processor, daily batch scheduling no compliance processor.
- **Unico ponto de atencao no worker:** `notification.processor.ts` usa `this.logger.log()` como placeholder para envio real de email/WhatsApp/SMS -- isso e esperado para desenvolvimento, mas precisa ser substituido por integracao real em producao.

---

## Ordem de Implementacao Sugerida

1. **Types + API client + Query keys** (fundacao para todas as paginas)
2. **Navegacao (PpctCompanyNav)** + correcao link "Abrir"
3. **Employees page** (prioridade alta conforme usuario)
4. **Compliance dashboard** (visao geral da empresa)
5. **Rounds page** (fluxo operacional principal)
6. **Templates page** (dependencia das rodadas)
7. **Objections page** (fluxo de ressalvas)
8. **TQAs page** (fluxo de assinatura)
9. **Conversations page**
10. **Audit logs page**
11. **Portal do colaborador** (pagina publica)
12. **Portal assinatura TQA** (pagina publica)
13. **Verificacao TQA** (pagina publica)
