---
name: Multi-Tenant Auth System
overview: Implementar sistema multi-tenant no RBAC existente, com tabela de tenants, features como entitlements por tenant, e papel de manager para gestao de usuarios/grupos dentro do escopo do tenant.
todos:
  - id: migration
    content: Criar migration 1700000003000-CreateMultiTenancy com todas as novas tabelas e alteracoes
    status: pending
  - id: domain-types
    content: "Atualizar tipos do dominio (@repo/domain): JwtUserClaims, AuthenticatedUser, UserWithProfile, novas interfaces de Tenant/Feature"
    status: pending
  - id: domain-permissions
    content: Adicionar novas permission keys (admin.tenants.*, admin.features.*, tenant.*) ao catalogo
    status: pending
  - id: entities
    content: Criar entidades TypeORM novas (Tenant, Feature, FeaturePermission, TenantFeature, PermissionGroupFeature) e atualizar existentes (User, PermissionGroup)
    status: pending
  - id: authz-compute
    content: Atualizar AuthorizationRepository.computeEffectivePermissionsFromDb para resolver via features
    status: pending
  - id: auth-jwt
    content: Atualizar JWT payload, JwtStrategy e LoadUserAuthorizationGuard com tenantId
    status: pending
  - id: tenant-guard
    content: Criar TenantScopeGuard e decorator @TenantScoped() para isolamento
    status: pending
  - id: admin-endpoints
    content: "Criar TenantsModule com endpoints admin: CRUD tenants, gerenciar features de tenant"
    status: pending
  - id: manager-endpoints
    content: "Criar endpoints de manager: CRUD usuarios/grupos no tenant, atribuir features a grupos, atribuir grupos a usuarios"
    status: pending
  - id: app-module
    content: Registrar novas entidades e modulos no AppModule
    status: pending
  - id: frontend-types
    content: Atualizar tipos do frontend (web/lib/api/types.ts) com tenantId
    status: pending
  - id: seed
    content: Atualizar seed-admin.ts com tenant e manager de exemplo
    status: pending
isProject: false
---

# Multi-Tenant no Sistema de Autenticacao

## Arquitetura Atual

O sistema ja possui um RBAC funcional:
- `users` -> `user_permission_groups` -> `permission_groups` -> `permission_group_permissions` -> permission_keys
- `user_permissions` (overrides diretos)
- Guards: `JwtAuthGuard` -> `LoadUserAuthorizationGuard` -> `PermissionGuard`
- Cache L1 (in-memory) + L2 (Redis) para permissoes efetivas

## Modelo de Dados Proposto

```mermaid
erDiagram
    tenants ||--o{ users : "has"
    tenants ||--o{ tenant_features : "has"
    tenants ||--o{ permission_groups : "scopes"
    features ||--o{ tenant_features : "assigned to"
    features ||--o{ feature_permissions : "grants"
    features ||--o{ permission_group_features : "assigned to"
    permission_groups ||--o{ permission_group_features : "has"
    permission_groups ||--o{ permission_group_permissions : "has (system)"
    permission_groups ||--o{ user_permission_groups : "assigned to"
    users ||--o{ user_permission_groups : "has"
    users ||--o{ user_permissions : "has"

    tenants {
        uuid id PK
        varchar slug UK
        varchar name
        timestamp created_at
        timestamp updated_at
    }
    features {
        uuid id PK
        varchar slug UK
        varchar name
        text description
        timestamp created_at
        timestamp updated_at
    }
    feature_permissions {
        uuid feature_id FK
        varchar permission_key
    }
    tenant_features {
        uuid tenant_id FK
        uuid feature_id FK
    }
    permission_group_features {
        uuid permission_group_id FK
        uuid feature_id FK
    }
```

### Novas tabelas
- **`tenants`** - id, slug, name, created_at, updated_at
- **`features`** - id, slug, name, description (catalogo global de features, ex: "Modulo Exemplo")
- **`feature_permissions`** - feature_id, permission_key (cada feature concede N permission_keys)
- **`tenant_features`** - tenant_id, feature_id (features contratadas pelo tenant)
- **`permission_group_features`** - permission_group_id, feature_id (features atribuidas a um grupo)

### Colunas adicionadas
- **`users.tenant_id`** - UUID nullable FK para tenants (NULL = admin global)
- **`permission_groups.tenant_id`** - UUID nullable FK para tenants (NULL = grupo de sistema como "admin")

## Hierarquia de Papeis

```mermaid
flowchart TD
    Admin["Admin (tenant_id = NULL)"]
    Manager["Manager (pertence a um tenant)"]
    User["User (pertence a um tenant)"]

    Admin -->|"gerencia tudo"| Tenants["Tenants"]
    Admin -->|"gerencia tudo"| AllUsers["Todos os Usuarios"]
    Admin -->|"define"| Features["Catalogo de Features"]
    Admin -->|"atribui features"| TenantFeatures["Features do Tenant"]
    Manager -->|"dentro do seu tenant"| TenantUsers["Usuarios do Tenant"]
    Manager -->|"cria/edita"| TenantGroups["Grupos do Tenant"]
    Manager -->|"atribui features disponíveis"| GroupFeatures["Features dos Grupos"]
    Manager -->|"atribui grupos"| UserGroups["Grupos dos Usuarios"]
```

- **Admin** (`tenant_id = NULL`): Acesso total. Gerencia tenants, features, todos os usuarios.
- **Manager** (`tenant_id = X`): Gerencia apenas usuarios, grupos e features dentro do seu tenant. So pode atribuir a grupos as features que o tenant possui.
- **User** (`tenant_id = X`): Usuario final, recebe permissoes via grupos do tenant.

## Novas Permission Keys

```typescript
// Adicionar ao PERMISSION_CATALOG e ao domain
'admin.tenants.read',      // listar/ver tenants
'admin.tenants.write',     // criar/editar/excluir tenants
'admin.features.read',     // listar features do catalogo
'admin.features.write',    // criar/editar features, atribuir a tenants
'tenant.users.read',       // listar usuarios do tenant
'tenant.users.write',      // criar/editar usuarios no tenant
'tenant.groups.read',      // listar grupos do tenant
'tenant.groups.write',     // criar/editar grupos, atribuir features a grupos
```

## Resolucao de Permissoes Efetivas

O `computeEffectivePermissionsFromDb` sera atualizado para resolver permissoes de duas fontes:
1. **Grupos de sistema** (tenant_id = NULL): via `permission_group_permissions` (sem mudanca)
2. **Grupos de tenant** (tenant_id != NULL): via `permission_group_features` -> `feature_permissions`

Resultado final = UNION de ambas + `user_permissions` diretos.

## Tenant Guard (Isolamento)

Novo guard `TenantScopeGuard` que:
1. Extrai `tenantId` do usuario autenticado
2. Para rotas com `@TenantScoped()`, garante que o usuario so acesse dados do seu tenant
3. Injeta `tenantId` no request para uso nos repositorios

## Alteracoes na Camada de Dominio (`@repo/domain`)

**Arquivo** [`apps/packages/domain/src/authorization/types.ts`](apps/packages/domain/src/authorization/types.ts):
- Adicionar `tenantId: string | null` a `JwtUserClaims` e `AuthenticatedUser`
- Adicionar `tenantId: string | null` e `tenantSlug: string | null` a `UserEffectivePermissions`

**Arquivo** [`apps/packages/domain/src/user/types.ts`](apps/packages/domain/src/user/types.ts):
- Adicionar `tenantId: string | null` a `UserWithProfile`

**Novos tipos**:
- `TenantRecord`, `FeatureRecord`, `FeatureWithPermissions`
- `ITenantRepository`, `IFeatureRepository`

**Arquivo** [`apps/packages/domain/src/authorization/permission-keys.ts`](apps/packages/domain/src/authorization/permission-keys.ts):
- Adicionar as novas permission keys

## Alteracoes na API (NestJS)

### Migration `1700000003000-CreateMultiTenancy`
- Cria tabelas: `tenants`, `features`, `feature_permissions`, `tenant_features`, `permission_group_features`
- Adiciona `tenant_id` em `users` e `permission_groups`
- Insere grupo `manager` com permissions `tenant.*`
- Seed features iniciais a partir do catalogo existente (ex: "example" feature com `example.items.read` e `example.items.write`)

### Entidades TypeORM (novas)
- `TenantEntity` em `src/tenants/entities/tenant.entity.ts`
- `FeatureEntity` em `src/tenants/entities/feature.entity.ts`
- `FeaturePermissionEntity` em `src/tenants/entities/feature-permission.entity.ts`
- `TenantFeatureEntity` em `src/tenants/entities/tenant-feature.entity.ts`
- `PermissionGroupFeatureEntity` em `src/authorization/entities/permission-group-feature.entity.ts`

### Entidades TypeORM (alteradas)
- [`UserEntity`](apps/apps/api/src/users/entities/user.entity.ts): adicionar `tenantId` column + relation
- [`PermissionGroupEntity`](apps/apps/api/src/authorization/entities/permission-group.entity.ts): adicionar `tenantId` column + relation

### Modulo de Tenants (`src/tenants/`)
- `tenants.module.ts`, `tenants.controller.ts`, `tenants.service.ts`, `tenants.repository.ts`
- **Endpoints Admin**:
  - `GET /admin/tenants` - listar tenants
  - `POST /admin/tenants` - criar tenant
  - `PATCH /admin/tenants/:id` - atualizar tenant
  - `GET /admin/tenants/:id/features` - features do tenant
  - `PUT /admin/tenants/:id/features` - definir features do tenant
- **Endpoints Manager** (tenant-scoped):
  - `GET /tenant/users` - listar usuarios do meu tenant
  - `POST /tenant/users` - criar usuario no meu tenant
  - `PATCH /tenant/users/:id` - editar usuario
  - `GET /tenant/groups` - listar grupos do meu tenant
  - `POST /tenant/groups` - criar grupo
  - `PATCH /tenant/groups/:id` - editar grupo
  - `PUT /tenant/groups/:id/features` - definir features do grupo
  - `PUT /tenant/users/:id/groups` - atribuir grupos ao usuario
  - `GET /tenant/features` - features disponiveis no meu tenant

### Alteracoes no AuthorizationRepository
- [`authorization.repository.ts`](apps/apps/api/src/authorization/repositories/authorization.repository.ts): atualizar `computeEffectivePermissionsFromDb` para tambem resolver via `permission_group_features` -> `feature_permissions`
- `listGroups()` passa a aceitar `tenantId` opcional para filtrar

### Alteracoes no Auth Flow
- [`auth.service.ts`](apps/apps/api/src/auth/auth.service.ts): incluir `tenantId` no JWT payload e no `getMe()`
- [`jwt.strategy.ts`](apps/apps/api/src/auth/jwt.strategy.ts): validar `tenantId` no payload
- [`load-user-authorization.guard.ts`](apps/apps/api/src/authorization/load-user-authorization.guard.ts): incluir `tenantId` no `AuthenticatedUser` merged

### Novo Guard
- `TenantScopeGuard` + decorator `@TenantScoped()` - garante isolamento por tenant nas rotas de manager

### Registrar novas entidades
- [`app.module.ts`](apps/apps/api/src/app.module.ts): adicionar novas entidades ao TypeORM e novo modulo `TenantsModule`

## Alteracoes no Frontend (Next.js)

- [`apps/apps/web/lib/api/types.ts`](apps/apps/web/lib/api/types.ts): adicionar `tenantId` a `UserWithProfile`
- Novas funcoes de API para tenant management em `lib/tenant/api.ts`
- Paginas admin e manager serao implementadas em fase posterior (ou nesta, conforme prioridade)

## Seed de Dados

Atualizar [`seed-admin.ts`](apps/apps/api/src/scripts/seed-admin.ts) para:
- Criar um tenant exemplo
- Criar um usuario manager de exemplo no tenant

## Fluxo de Resolucao de Permissoes Atualizado

```mermaid
flowchart LR
    UserReq["Request Autenticado"]
    JWT["JWT: sub, email, tenantId"]
    LoadGuard["LoadUserAuthorizationGuard"]
    ComputeEff["computeEffectivePermissions"]
    SystemGroups["Grupos de Sistema (tenant_id=NULL)"]
    TenantGroups["Grupos de Tenant"]
    PGP["permission_group_permissions"]
    PGF["permission_group_features"]
    FP["feature_permissions"]
    UP["user_permissions"]
    EffPerms["Permissoes Efetivas"]
    PermGuard["PermissionGuard"]

    UserReq --> JWT --> LoadGuard --> ComputeEff
    ComputeEff --> SystemGroups --> PGP --> EffPerms
    ComputeEff --> TenantGroups --> PGF --> FP --> EffPerms
    ComputeEff --> UP --> EffPerms
    EffPerms --> PermGuard
```
