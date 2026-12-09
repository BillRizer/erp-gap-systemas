---
name: Full rules compliance refactor
overview: "Refactor the entire monorepo (API, Web, Worker, packages) to fully comply with all 9 convention rules: migrate API to src/modules/, convert DTOs to Zod, add pagination everywhere, fix queues, restructure Web into pages/use-cases/hooks/shared, enforce English naming, and migrate tests to Vitest with full spec coverage."
todos:
  - id: rule-reconcile
    content: Rewrite dto-validation-conventions.mdc to describe the Zod stack (reconcile contradiction with api-conventions)
    status: pending
  - id: api-structure
    content: "Phase 1: Migrate API flat domains into src/modules/{feature}/, flatten repositories, update all imports + app.module entity registration, build"
    status: pending
  - id: api-zod-dtos
    content: "Phase 2: Convert all 32 DTOs to Zod, add ZodValidationPipe, replace global ValidationPipe in main.ts, remove/wire orphan DTOs"
    status: pending
  - id: api-pagination
    content: "Phase 3: Add ListQueryDto/SearchQueryDto + findPaginated helper with correct meta shape; paginate all 11 list endpoints"
    status: pending
  - id: queues
    content: "Phase 4: Fix example queue (name, shared payload, defaultJobOptions, API producer); rename mail processor/constants; dedupe job options"
    status: pending
  - id: naming-english
    content: "Phase 5: Translate Portuguese comments/identifiers to English across api/worker/packages; rename non-kebab web files"
    status: pending
  - id: web-layers
    content: "Phase 6: Add pages/, use-cases/, hooks/{admin,tenant}, components/shared/; thin out fat app/ routes; add lib types"
    status: pending
  - id: web-pagination-forms
    content: "Phase 7: Wire search+pagination on all web listings; migrate admin/tenant CRUD forms to TanStack Form + Zod"
    status: pending
  - id: tests-vitest
    content: "Phase 8: Migrate API+worker to Vitest; add web vitest config; write all missing co-located specs"
    status: pending
isProject: false
---

# Full Rules Compliance Refactor

Refactor the whole monorepo to obey every rule in [.cursor/rules/index.mdc](.cursor/rules/index.mdc). Decisions confirmed: convert DTOs to **Zod**, migrate API to **`src/modules/{feature}/`**, migrate tests to **Vitest + write all missing specs**, and **change code to obey rules**.

This is a large, high-churn refactor. It is sequenced so each phase leaves the repo buildable. Recommend committing per phase.

## One required rule reconciliation
`api-conventions.mdc` (Zod) and `dto-validation-conventions.mdc` (class-validator) contradict each other. To make "obey the rules" coherent with the Zod choice, [.cursor/rules/dto-validation-conventions.mdc](.cursor/rules/dto-validation-conventions.mdc) will be rewritten to describe the Zod stack (`ZodValidationPipe`, schema+inferred-type, `.partial()` for updates). This is the only rule file edited; all other changes are code.

## Phase 1 — API structure -> `src/modules/{feature}/`
Move the 6 flat domains into `src/modules/`, flatten repositories out of `repositories/` subfolders, and split-vs-merge controllers per rule.
- Move `src/auth`, `src/users`, `src/tenants`, `src/admin`, `src/authorization`, `src/example` -> `src/modules/<feature>/`.
- Keep infra (`common/`, `config/`, `mail/`, `redis/`, `migrations/`, `scripts/`) at `src/` root.
- Flatten `repositories/*.repository.ts` to `{feature}.repository.ts` where one repo per feature; keep multi-repo features (auth, users) as multiple `*.repository.ts` files directly under the feature folder.
- Update all imports (deep relative paths), `tsconfig` paths if any, and entity registration in [apps/apps/api/src/app.module.ts](apps/apps/api/src/app.module.ts).
- Verify with `pnpm --filter api build`.

## Phase 2 — API DTOs -> Zod
Convert all 32 class-validator DTOs to Zod schemas per [api-conventions.mdc](.cursor/rules/api-conventions.mdc) (schema + `z.infer` type, `.partial()` updates, `z.transform()` for email lowercase/trim).
- Add a `ZodValidationPipe` (via `nestjs-zod` or a small custom pipe) and replace the global `ValidationPipe` in [apps/apps/api/src/main.ts](apps/apps/api/src/main.ts).
- Replace Joi env validation only if desired; rule still allows Joi for env, so leave `config/validation.ts` as-is.
- Delete orphan DTOs (`users/dto/update-theme`, `update-profile-image`, `update-brand-image`, `common/dto/confirm-password`, `common/dto/pagination`) or wire them in; confirm per file.

## Phase 3 — API pagination (every list endpoint)
Implement the [pagination-conventions](.cursor/rules/pagination-conventions.mdc) contract and apply to all 11 list endpoints.
- Add `common/dto/list-query.dto.ts` (`q,page,size,sort`) and `common/dto/search-query.dto.ts` as Zod schemas.
- Rewrite `common/helpers/paginate.ts` to return `meta:{currentPage,perPage,totalItems,totalPages}` and add a repo `findPaginated` helper pattern.
- Paginate: `admin/users`, `admin/access/groups`, `admin/access/permissions`, `admin/mail/templates`, `admin/tenants`, `admin/tenants/:id/features`, `admin/features`, `tenant/users`, `tenant/groups`, `tenant/features`, `example/items` (use `findAndCount` + skip/take/order).

## Phase 4 — Queue conventions (worker + shared)
Fix the non-conformant example queue and mail naming per [queue-conventions](.cursor/rules/queue-conventions.mdc).
- `EXAMPLE_QUEUE_NAME` -> `'example.send'`; move `ExampleJobPayload` into `packages/shared/src/example/queue.constants.ts`; add mirrored `defaultJobOptions` in worker + add API producer (`example-queue.service.ts` + `BullModule.registerQueue`).
- Rename `worker/src/mail/email.processor.ts` -> `mail.processor.ts` (class `MailProcessor`); rename `packages/shared/src/mail/email-queue.constants.ts` -> `queue.constants.ts`.
- Remove duplicated `attempts/backoff` on each `.add()` in [apps/apps/api/src/mail/mail-queue.service.ts](apps/apps/api/src/mail/mail-queue.service.ts).

## Phase 5 — Naming / English enforcement
Per [naming-conventions](.cursor/rules/naming-conventions.mdc): all code identifiers and comments in English (UI copy / email body / pt-BR locale strings may stay).
- Translate Portuguese comments + code in: `api/src/main.ts`, `auth.controller.ts`, `auth.service.ts`, auth/users DTO messages, `admin-mail.service.ts`, `worker/src/main.ts`, `worker/Dockerfile.dev`.
- Rename Portuguese **identifiers** in `packages/shared/src/mail/email-templates.ts` (`valorDoBem`->`assetValue`, `parcelaInicial`->`initialInstallment`, `tipoBem`->`assetType`) and update the coupled `mail/src/templates/lead-simulation.hbs` keys.
- Web: rename `components/Providers.tsx`->`providers.tsx`, `components/dev/BreakpointIndicator.tsx`->`breakpoint-indicator.tsx`, `hooks/useAuth.ts`->`use-auth.ts`; translate pt-BR code comments in `lib/api/types.ts`, `lib/auth/access.ts`.

## Phase 6 — Web architecture layers
Per [web-conventions](.cursor/rules/web-conventions.mdc), introduce missing layers and thin out fat routes.
- Create `pages/{domain}/{domain}-page.tsx` for admin-users, admin-tenants, admin-access, admin-email, tenant-users, tenant-groups, example; make each `app/**/page.tsx` a thin import.
- Move inline `useQuery/useMutation` into `hooks/{admin,tenant,example}/use-*-queries.ts`; add `lib/{admin,tenant}/types.ts`.
- Extract pure logic to `use-cases/{domain}/{action}.use-case.ts` (e.g. permission checks in `lib/auth/access.ts`).
- Add `components/shared/` with `SearchInput`, `DataTable`, `Pagination`; fix `types/api.ts` (or move to `lib/api/types.ts`) to the correct `PaginationMeta` shape.

## Phase 7 — Web pagination + forms
- Wire search + pagination on all listings (admin/tenant/example) using the shared components + `useDebounce` + page/size/sort state; API client functions in `lib/{domain}/api.ts` return `PaginatedResponse<T>` with `q,page,size,sort`.
- Migrate admin/tenant CRUD forms from `useState`+native `<form>` to **TanStack Form + Zod** (schemas in `lib/{domain}/schemas.ts`).

## Phase 8 — Tests -> Vitest + coverage
- Switch API + worker test runner to **Vitest** (`vitest.config.ts`, replace `@jest/globals` imports, update `package.json` scripts); add `vitest.config.ts` to web.
- Write co-located `.spec.ts` for all 27 missing API units (services, controllers, repositories), 3 queue specs (worker processors + API mail-queue service), and web `use-cases/**/*.use-case.spec.ts`.

```mermaid
flowchart LR
  p1[Phase1 modules] --> p2[Phase2 Zod DTOs]
  p2 --> p3[Phase3 API pagination]
  p1 --> p4[Phase4 queues]
  p3 --> p5[Phase5 naming]
  p4 --> p5
  p5 --> p6[Phase6 web layers]
  p6 --> p7[Phase7 web pagination forms]
  p7 --> p8[Phase8 vitest specs]
```

## Risks / notes
- Phase 1 (module move) and Phase 2 (Zod) touch nearly every API file; do them first while the tree is small, build after each.
- There are uncommitted changes already in the working tree; recommend committing or stashing current work before starting so the refactor diff is reviewable.
- Auth/RBAC and multi-tenancy already comply (0 violations) — no changes needed there beyond the structural move.