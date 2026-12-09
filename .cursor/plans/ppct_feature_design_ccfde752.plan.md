---
name: PPCT Feature Design
overview: Design document for implementing the PPCT (Programa de Prevenção de Conflitos Trabalhistas) feature within the existing boilerplate multi-tenant architecture, leveraging BullMQ workers for scalability, an append-only audit log system, and the existing feature-flag mechanism for access control.
todos:
  - id: phase-1-foundation
    content: "Fase 1: Migration de banco (audit_logs, ppct_companies, ppct_employees), FeatureGuard, AuditService, CRUD empresas/colaboradores, import XLSX via worker"
    status: completed
  - id: phase-2-questionnaires
    content: "Fase 2: Motor de questionarios (templates, rodadas, respostas), portal do colaborador (magic link), disparo/encerramento/lembretes via workers"
    status: completed
  - id: phase-3-compliance
    content: "Fase 3: Ressalvas (fluxo completo), compliance score (worker recalculo diario), dashboard, alertas automaticos"
    status: completed
  - id: phase-4-tqa
    content: "Fase 4: Geracao TQA PDF (worker), SHA-256 + QR code, fluxo de assinatura digital, verificacao publica, versionamento"
    status: completed
  - id: phase-5-notifications
    content: "Fase 5: Central de notificacoes multi-canal (worker), relatorios/analytics (worker), exportacao CSV/PDF"
    status: completed
isProject: false
---

# Design Doc -- PPCT (Programa de Prevenção de Conflitos Trabalhistas)

**Status:** Draft
**Base Legal:** CLT Art. 507-B, Lei 13.467/2017
**PRD de Referencia:** `PRD_PPCT_Lexicall_NayaraSantos.md`

---

## 1. Contexto da Arquitetura Existente

O boilerplate possui uma arquitetura multi-tenant com feature flags ja implementada:

- **API** (`apps/api`): NestJS + TypeORM (PostgreSQL), BullMQ
- **Worker** (`apps/worker`): NestJS consumindo filas BullMQ
- **Web** (`apps/web`): Next.js + React Query
- **Packages**: `@repo/domain` (types, interfaces), `@repo/shared` (constantes de filas)
- **Auth**: JWT + RBAC com `PermissionGuard`, `TenantScopeGuard`, `LoadUserAuthorizationGuard`
- **Feature Flags**: `features` -> `tenant_features` (M:N) -> `feature_permissions` (feature -> permission keys)

### Entidades existentes relevantes

```
TenantEntity -> UserEntity (1:N)
FeatureEntity -> TenantFeatureEntity (M:N com tenants)
FeatureEntity -> FeaturePermissionEntity (1:N com permission keys)
PermissionGroupEntity -> PermissionGroupFeatureEntity (M:N com features)
```

### Padrao de Workers existente

- API registra filas via `BullModule.registerQueue()`
- Worker registra processors via `@Processor()` + `WorkerHost`
- Constantes de filas em `@repo/shared`
- O exemplo existente esta em [`apps/apps/worker/src/example/example.processor.ts`](apps/apps/worker/src/example/example.processor.ts)

---

## 2. Decisoes Arquiteturais

### 2.1 Feature Gating (Acesso Condicional)

Usar o sistema existente de feature flags. Criar uma feature `ppct` que, ao ser ativada para um tenant, desbloqueia todas as permission keys do modulo PPCT.

```
Feature slug: "ppct"
Permission keys:
  - ppct.companies.read
  - ppct.companies.write
  - ppct.employees.read
  - ppct.employees.write
  - ppct.employees.import
  - ppct.questionnaires.read
  - ppct.questionnaires.write
  - ppct.rounds.read
  - ppct.rounds.write
  - ppct.rounds.dispatch
  - ppct.responses.read
  - ppct.objections.read
  - ppct.objections.manage
  - ppct.tqa.read
  - ppct.tqa.generate
  - ppct.tqa.approve
  - ppct.tqa.sign
  - ppct.compliance.read
  - ppct.reports.read
  - ppct.reports.export
  - ppct.audit.read
  - ppct.conversations.read
  - ppct.conversations.write
  - ppct.notifications.manage
```

**Fluxo de ativacao:**
1. Admin cria feature `ppct` via `POST /admin/features`
2. Admin ativa feature para o tenant via `PUT /admin/tenants/:id/features`
3. Tenant manager cria permission groups com subsets dessas permissions
4. Usuarios do tenant herdam permissions via grupos

**Guard adicional (novo)**: `FeatureGuard` -- verifica se o tenant do usuario tem a feature ativa antes de permitir acesso. Aplica-se como decorator `@RequireFeature('ppct')` nos controllers PPCT.

### 2.2 Auditoria (Append-Only Audit Log)

Nova tabela `audit_logs` com insercao somente (sem UPDATE/DELETE). Servico `AuditService` injetado nos modulos PPCT via interceptor global do modulo.

```sql
CREATE TABLE audit_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL,
  user_id       UUID,               -- NULL para acoes de sistema
  user_type     VARCHAR(32) NOT NULL, -- 'admin' | 'lawyer' | 'company_user' | 'employee' | 'system'
  action        VARCHAR(64) NOT NULL, -- 'create' | 'update' | 'delete' | 'view' | 'download' | 'sign' | 'dispatch' | 'login'
  entity_type   VARCHAR(64) NOT NULL, -- 'company' | 'employee' | 'round' | 'response' | 'tqa' | 'objection'
  entity_id     UUID,
  metadata      JSONB,               -- antes/depois, payload contextual
  ip            INET,
  user_agent    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_tenant ON audit_logs (tenant_id, created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX idx_audit_logs_user   ON audit_logs (user_id, created_at DESC);
```

Protecao: migration SQL aplica `REVOKE UPDATE, DELETE ON audit_logs FROM ...` para garantir imutabilidade.

### 2.3 Workers e Filas BullMQ

Filas separadas por responsabilidade, todas processadas pelo worker existente:

| Fila | Jobs | Prioridade |
|------|------|-----------|
| `ppct-notifications` | `send-email`, `send-whatsapp`, `send-sms`, `send-in-app` | Ressalvas = max, lembretes = normal |
| `ppct-questionnaire` | `dispatch-round`, `close-round`, `send-reminder` | Normal |
| `ppct-tqa` | `generate-tqa-pdf`, `verify-hash` | Normal |
| `ppct-compliance` | `recalculate-score`, `daily-score-batch`, `check-alerts` | Baixa |
| `ppct-import` | `import-employees-xlsx` | Normal |
| `ppct-reports` | `generate-report` | Baixa |

**Padrao de implementacao** (seguindo o existente):

1. Constantes em `@repo/shared`:
```typescript
// packages/shared/src/ppct/queue.constants.ts
export const PPCT_NOTIFICATION_QUEUE = 'ppct-notifications';
export const PPCT_QUESTIONNAIRE_QUEUE = 'ppct-questionnaire';
export const PPCT_TQA_QUEUE = 'ppct-tqa';
export const PPCT_COMPLIANCE_QUEUE = 'ppct-compliance';
export const PPCT_IMPORT_QUEUE = 'ppct-import';
export const PPCT_REPORTS_QUEUE = 'ppct-reports';
```

2. API enfileira via `@InjectQueue()`:
```typescript
@InjectQueue(PPCT_QUESTIONNAIRE_QUEUE)
private readonly questionnaireQueue: Queue
```

3. Worker processa via Processors:
```typescript
@Processor(PPCT_QUESTIONNAIRE_QUEUE)
export class QuestionnaireProcessor extends WorkerHost { ... }
```

### 2.4 Multi-tenancy e Modelo de Dados

O PPCT adiciona um nivel de hierarquia: `Tenant -> Company -> Employee`. Um tenant (o escritorio Nayara Santos ou similar) gerencia varias empresas-clientes. Cada empresa tem seus colaboradores.

---

## 3. Modelo de Dados (Entidades Novas)

### Diagrama de Relacionamentos

```mermaid
erDiagram
    TenantEntity ||--o{ PpctCompany : "1:N"
    PpctCompany ||--o{ PpctEmployee : "1:N"
    PpctCompany ||--o{ QuestionnaireRound : "1:N"
    PpctCompany ||--o{ QuestionnaireTemplate : "0:N"
    QuestionnaireRound ||--o{ QuestionnaireResponse : "1:N"
    PpctEmployee ||--o{ QuestionnaireResponse : "1:N"
    QuestionnaireResponse ||--o{ Objection : "0:N"
    PpctEmployee ||--o{ Tqa : "0:N"
    Tqa ||--o{ TqaSignature : "1:N"
    Objection ||--o{ ScheduledConversation : "0:1"
    PpctCompany ||--o{ Tqa : "1:N"
    QuestionnaireTemplate ||--o{ TemplateQuestion : "1:N"
```

### Entidades Principais

**ppct_companies** (Empresa-Cliente)
```
id, tenant_id (FK), razao_social, nome_fantasia, cnpj (unique per tenant),
ramo_atividade, endereco (JSONB), contato_rh (JSONB),
data_inicio_contrato, plano (JSONB), sindicato_nome, sindicato_cnpj,
logo_url, status (enum), cycle_config (JSONB), created_at, updated_at
```

**ppct_employees** (Colaborador)
```
id, company_id (FK), nome, cpf, ctps_numero, ctps_serie,
data_admissao, cargo, unidade, salario_base,
adicional_tipo, adicional_percentual, beneficios (JSONB),
jornada, banco_de_horas, aso_resultado, aso_data,
ferias_situacao, email, telefone, status (enum),
compliance_score, data_desligamento, created_at, updated_at
```

**ppct_employee_history** (Historico de alteracoes)
```
id, employee_id (FK), changed_by (FK user), field_name,
old_value (TEXT), new_value (TEXT), created_at
```

**ppct_questionnaire_templates**
```
id, company_id (FK nullable, null = global), tenant_id (FK),
name, description, created_by (FK user), created_at, updated_at
```

**ppct_template_questions**
```
id, template_id (FK), category (enum), question_text,
question_type (enum: yes_no | text | scale | multi_select),
is_required, conditional_field, sort_order, is_system (bool)
```

**ppct_rounds** (Rodadas)
```
id, company_id (FK), template_id (FK), data_abertura, data_encerramento,
status (enum: created | open | closed | completed | objection_pending),
criado_por (FK user), created_at, updated_at
```

**ppct_responses** (Respostas)
```
id, round_id (FK), employee_id (FK), token (unique), token_expires_at,
data_resposta, respostas (JSONB), tem_ressalva (bool),
ip (INET), user_agent, geolocation, created_at
```

**ppct_objections** (Ressalvas)
```
id, response_id (FK), employee_id (FK), round_id (FK),
descricao, categoria (enum), prioridade (enum: alta | media | baixa),
evidencias (JSONB), status (enum: open | resolved_no_action |
awaiting_confirmation | resolved | maintained | in_mediation | critical),
analise_interna, advogado_id (FK user), resolucao,
data_resolucao, created_at, updated_at
```

**ppct_tqas** (Termos de Quitacao)
```
id, company_id (FK), employee_id (FK), numero_serie (unique per company),
versao, periodo_inicio, periodo_fim, modo (enum: annual | termination | partial),
obrigacoes_discriminadas (JSONB), tem_ressalva (bool),
status (enum: draft | awaiting_employee_sign | awaiting_company_sign |
  awaiting_lawyer_sign | signed | archived | revoked),
hash_sha256, pdf_storage_key, advogado_id (FK user), qr_verification_token,
created_at, updated_at
```

**ppct_tqa_signatures**
```
id, tqa_id (FK), signer_type (enum: employee | company | lawyer),
signer_id, signed_at, ip, user_agent, device_info, geolocation,
method (enum: electronic | typed_name)
```

**ppct_notifications**
```
id, tenant_id (FK), recipient_type, recipient_id, channel (enum),
template_key, payload (JSONB), status (enum: queued | sent | delivered |
  failed | bounced), sent_at, delivered_at, error_message,
retry_count, created_at
```

**ppct_scheduled_conversations**
```
id, company_id (FK), objection_id (FK nullable), participantes (JSONB),
data_hora, formato (enum), pauta, link_videoconferencia,
ata, created_by (FK user), created_at, updated_at
```

---

## 4. Arquitetura de Modulos NestJS

### API (`apps/api`)

```
src/ppct/
  ppct.module.ts                     -- modulo raiz, importa submodulos
  guards/
    feature.guard.ts                 -- @RequireFeature('ppct')
  decorators/
    require-feature.decorator.ts
  interceptors/
    audit.interceptor.ts             -- interceptor que loga acoes automaticamente
  audit/
    audit.service.ts
    audit.repository.ts
    entities/audit-log.entity.ts
  companies/
    companies.controller.ts
    companies.service.ts
    companies.repository.ts
    entities/ppct-company.entity.ts
    dto/
  employees/
    employees.controller.ts
    employees.service.ts
    employees.repository.ts
    entities/ppct-employee.entity.ts
    entities/ppct-employee-history.entity.ts
    dto/
  questionnaires/
    questionnaires.controller.ts
    questionnaires.service.ts
    questionnaires.repository.ts
    entities/...
    dto/
  portal/                           -- endpoints publicos (magic link)
    portal.controller.ts
    portal.service.ts
  tqa/
    tqa.controller.ts
    tqa.service.ts
    tqa.repository.ts
    entities/...
    dto/
  objections/
    objections.controller.ts
    objections.service.ts
    entities/...
  compliance/
    compliance.controller.ts
    compliance.service.ts
  notifications/
    notifications.service.ts
    notifications.repository.ts
    entities/...
  reports/
    reports.controller.ts
    reports.service.ts
  conversations/
    conversations.controller.ts
    conversations.service.ts
    entities/...
  verification/                      -- endpoint publico de QR code
    verification.controller.ts
```

### Worker (`apps/worker`)

```
src/ppct/
  ppct.module.ts
  processors/
    notification.processor.ts        -- ppct-notifications
    questionnaire.processor.ts       -- ppct-questionnaire
    tqa.processor.ts                 -- ppct-tqa (PDF generation)
    compliance.processor.ts          -- ppct-compliance (score recalc)
    import.processor.ts              -- ppct-import (xlsx parsing)
    reports.processor.ts             -- ppct-reports
```

---

## 5. Fluxos Criticos

### 5.1 Disparo de Rodada de Questionarios

```mermaid
sequenceDiagram
    participant Adv as Advogado/RH
    participant API as API
    participant Q as BullMQ
    participant W as Worker
    participant N as NotificationQ
    participant Col as Colaborador

    Adv->>API: POST /ppct/rounds (dispatch)
    API->>API: Validate: empresa ativa, feature ativa, sem rodada aberta
    API->>API: Gerar tokens unicos por colaborador
    API->>Q: Enqueue ppct-questionnaire/dispatch-round
    API-->>Adv: 202 Accepted (roundId)

    W->>Q: Process dispatch-round
    loop Para cada colaborador
        W->>W: Criar QuestionnaireResponse (status=pending)
        W->>N: Enqueue ppct-notifications/send-email
    end
    W->>W: Audit log: round_dispatched

    Note over W,N: Lembretes agendados como delayed jobs (D-3, D-1)
```

### 5.2 Geracao de TQA

```mermaid
sequenceDiagram
    participant Adv as Advogado
    participant API as API
    participant Q as BullMQ TQA
    participant W as Worker
    participant S as Storage

    Adv->>API: POST /ppct/tqas/generate
    API->>API: Validar: sem ressalvas abertas, >= 1 rodada respondida
    API->>Q: Enqueue ppct-tqa/generate-tqa-pdf
    API-->>Adv: 202 Accepted

    W->>Q: Process generate-tqa-pdf
    W->>W: Consolidar dados de todas as rodadas do periodo
    W->>W: Gerar PDF com template legal
    W->>W: Calcular SHA-256 hash
    W->>W: Gerar QR code com token de verificacao
    W->>S: Upload PDF para storage
    W->>W: Salvar TQA entity (status=draft)
    W->>W: Audit log: tqa_generated
```

### 5.3 Fluxo de Assinatura

```mermaid
stateDiagram-v2
    [*] --> Draft : Advogado gera
    Draft --> AwaitEmployeeSign : Advogado aprova rascunho
    AwaitEmployeeSign --> AwaitCompanySign : Colaborador assina
    AwaitCompanySign --> AwaitLawyerSign : Empresa assina
    AwaitLawyerSign --> Signed : Advogado certifica
    Signed --> Archived : Periodo de retencao expira
    AwaitEmployeeSign --> Draft : Prazo expirado
    AwaitCompanySign --> Draft : Prazo expirado
    Signed --> Revoked : Invalidacao com justificativa
```

---

## 6. Feature Guard (Novo)

O sistema existente tem `PermissionGuard` que verifica permission keys do usuario. Para o PPCT, precisamos de um guard adicional que verifica se a **feature esta ativa para o tenant do usuario**.

```typescript
// ppct/guards/feature.guard.ts
@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tenantsRepo: TenantsRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const featureSlug = this.reflector.getAllAndOverride<string>(
      REQUIRE_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!featureSlug) return true;

    const req = context.switchToHttp().getRequest();
    const tenantId = req.user?.tenantId;
    if (!tenantId) throw new ForbiddenException('Tenant required');

    const features = await this.tenantsRepo.getTenantFeatures(tenantId);
    const hasFeature = features.some(f => f.slug === featureSlug);
    if (!hasFeature) throw new ForbiddenException('Feature not available');
    return true;
  }
}
```

Uso nos controllers:
```typescript
@Controller('ppct/companies')
@RequireFeature('ppct')
export class CompaniesController { ... }
```

---

## 7. Portal do Colaborador (Acesso Publico)

O portal do colaborador funciona via magic link (sem autenticacao JWT convencional). Requer um guard especifico:

- Endpoint publico (`@Public()`) com validacao por token: `GET /ppct/portal/:token`
- Token UUID unico por rodada + colaborador, armazenado em `ppct_responses.token`
- Token expira junto com a rodada (`token_expires_at`)
- Ao validar o token, injeta `employee_id` e `round_id` no request
- Registro de IP, user-agent e timestamp em cada acesso

---

## 8. Estrategia de Migracao (Faseamento)

### Fase 1 -- Fundacao (Sprint 1-2)
- Migration de banco: tabelas `audit_logs`, `ppct_companies`, `ppct_employees`, `ppct_employee_history`
- Feature `ppct` + permission keys no seed
- `FeatureGuard` + `@RequireFeature` decorator
- `AuditService` + `AuditInterceptor`
- CRUD de empresas-clientes
- CRUD + import XLSX de colaboradores (via worker `ppct-import`)

### Fase 2 -- Motor de Questionarios (Sprint 3-4)
- Tabelas: `ppct_questionnaire_templates`, `ppct_template_questions`, `ppct_rounds`, `ppct_responses`
- CRUD de templates de questionario
- Criacao e disparo de rodadas (via worker `ppct-questionnaire`)
- Portal do colaborador (magic link, resposta de questionario)
- Encerramento automatico de rodadas (scheduled/delayed jobs)
- Lembretes automaticos (D-3, D-1)

### Fase 3 -- Ressalvas e Compliance (Sprint 5-6)
- Tabelas: `ppct_objections`, `ppct_scheduled_conversations`
- Fluxo completo de ressalvas (registro, tratamento, resolucao)
- Score de compliance + worker `ppct-compliance` (recalculo diario + event-driven)
- Dashboard de compliance
- Alertas automaticos

### Fase 4 -- TQA e Assinatura (Sprint 7-8)
- Tabelas: `ppct_tqas`, `ppct_tqa_signatures`
- Geracao de TQA PDF (via worker `ppct-tqa`)
- Hash SHA-256 + QR code de verificacao
- Fluxo de assinatura digital (colaborador -> empresa -> advogado)
- Endpoint publico de verificacao de autenticidade
- Versionamento de TQAs

### Fase 5 -- Notificacoes e Relatorios (Sprint 9-10)
- Tabela: `ppct_notifications`
- Central de notificacoes multi-canal (email, WhatsApp, SMS, in-app)
- Worker `ppct-notifications` com rate limiting e retry
- Relatorios e analytics (via worker `ppct-reports`)
- Exportacao CSV/PDF

---

## 9. Escalabilidade via Workers

### Separacao de Responsabilidades

Cada fila tem seu proprio processor, permitindo escalar horizontalmente por tipo de carga:

```
docker-compose.prod.yml:
  worker-notifications:   # instancias dedicadas a notificacoes
    replicas: 2
  worker-tqa:              # geracao de PDF (CPU-intensive)
    replicas: 1
  worker-general:          # compliance, import, reports
    replicas: 1
```

### Retry e Dead Letter

```typescript
BullModule.registerQueue({
  name: PPCT_NOTIFICATION_QUEUE,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 86400 },   // 24h
    removeOnFail: { age: 604800 },      // 7d
  },
});
```

### Jobs Agendados (Cron-like)

- **Recalculo diario de compliance**: Delayed job que se re-enfileira ao completar
- **Encerramento automatico de rodadas**: Delayed job com data de encerramento como delay
- **Lembretes**: Delayed jobs com D-3 e D-1 como delay relativo ao encerramento

---

## 10. Seguranca

- Dados sensiveis (CPF, salario): colunas marcadas com `@Column({ select: false })` quando nao necessarios em listagens
- Tokens de portal: UUIDv4 + hash no banco, single-use por sessao
- Rate limiting ja existente via `ThrottlerModule`
- Endpoints publicos (portal, verificacao TQA) com throttle mais restritivo
- LGPD: consentimento registrado no primeiro acesso do colaborador ao portal
- Audit logs com retention policy de 7 anos (enforced via job de cleanup)

---

## 11. Dependencias Novas

| Pacote | Uso |
|--------|-----|
| `pdfkit` ou `@react-pdf/renderer` | Geracao de TQA em PDF |
| `qrcode` | Geracao de QR code para verificacao |
| `xlsx` / `exceljs` | Import/export de planilhas |
| `crypto` (nativo) | SHA-256 hashing |
| `@nestjs/schedule` | Cron jobs para compliance diario |

---

## 12. Riscos e Mitigacoes

| Risco | Impacto | Mitigacao |
|-------|---------|-----------|
| Volume de notificacoes saturar fila | Atraso em entregas criticas (ressalvas) | Prioridade por tipo de job + filas separadas |
| PDF generation lenta para TQAs complexos | Timeout no worker | Timeout configuravel + fila dedicada |
| Import XLSX com 500+ linhas travar | UX ruim | Processamento assincrono via worker + progress tracking |
| Dados de auditoria crescerem exponencialmente | Custo de storage | Particionamento por mes + archival apos 7 anos |
| Feature flag desativada com dados existentes | Dados orfaos | Dados permanecem, acesso apenas bloqueado; reativacao restaura acesso |
