# Product alcohol degree

## Objective
Persist an optional alcohol percentage for catalog products, populate it for the 11 reference products using the degrees already stated in their descriptions, and show it only on the product detail page.

## Problem and rationale
Alcohol degree currently appears only as unstructured description text. A nullable numeric field allows the API to return the value reliably while keeping the catalog card unchanged. Existing seed descriptions state the reference values; use those project claims as initial data.

## Scope and constraints
- Add nullable `grado_alcohol` product field and expose it through catalog create/update/read paths.
- Add an additive migration for existing installations and seed/backfill the 11 reference products from their current descriptions.
- Display the optional degree only in product detail, with a clear percent label; never render it in catalog cards.
- Keep domain/application layers independent of persistence/framework concerns.
- Preserve existing uncommitted work; no remote operations.

## TDD configuration
- Mode: enabled by repository `AGENTS.md`.
- Source: `/home/luissagnay/Desktop/ls/projects/sureno-microservices/AGENTS.md` instructions supplied in session.
- Frontend runner: `pnpm test --watch=false --include=src/app/features/catalog/pages/product-detail.page.spec.ts` from `frontend/`.
- Backend runner: inspect `ms-catalog/package.json` before implementation and use its existing focused test command.

## Authorized scope
The requested field, reference values, API plumbing, persistence migration, and detail-only display.

## Acceptance criteria
- `grado_alcohol` is optional/null-safe in writes and reads and has numeric validation.
- All 11 reference products have structured values matching their existing descriptions: 26, 9, 30, 30, 5, 5, 6, 15, 15, 12, and 16 percent respectively.
- Existing installations are upgraded with an additive migration that backfills reference products.
- Product detail displays the value with `%` when present and omits it when null.
- Product detail presents volume and alcohol degree together on one horizontal row in harmonious, legible secondary text, distinct from the title and description.
- Catalog cards never display the value.
- Applicable focused backend and frontend tests pass.

## Tasks
- [x] A1 — Add optional field to catalog domain, persistence, validation, API response/write paths, with migration/backfill and focused backend tests. Route: delegated (writer trigger; touches multiple non-trivial backend files). Trigger evidence: mapping identified entity, repository, service, validation, and migrations as separate files. Evidence: `pnpm exec vitest run src/catalog/catalog.service.spec.ts` in `ms-catalog/` passed 9/9; `pnpm build` in `ms-catalog/` succeeded.
- [x] A2 — Add field to frontend product model and show it only on detail, with focused template tests. Route: delegated (same bounded writer owns coordinated backend/frontend implementation). Trigger evidence: behavior crosses backend contract and frontend detail component. Evidence: `pnpm test --watch=false --include=src/app/features/catalog/pages/product-detail.page.spec.ts --include=src/app/features/catalog/pages/catalog.page.spec.ts` in `frontend/` passed 23/23 and confirms the card omits the degree.

## Progress and verification
- Exploration found that reference descriptions already state degrees; these are project-provided values, not independently certified measurements.
- Migration and frontend/backend implementation are complete. Reference values match claims already present in seed descriptions and were not independently verified.
- `git diff --check` passed.
- Follow-up visual adjustment: `.detail-product-facts` aligns volume and alcohol on one row with larger type. RED observed when the spec expected the shared row before its markup existed; GREEN: `pnpm test --watch=false --include=src/app/features/catalog/pages/product-detail.page.spec.ts` in `frontend/` passed 10/10.
- Latest visual refinement reduces the facts to `clamp(0.84rem, 1vw, 0.95rem)` with medium-bold weight while preserving the shared row. Styling-only; no tests run as requested.
- The broad backend `pnpm test` command also invoked database-dependent E2E tests and failed because database password configuration is unavailable; the focused Vitest suite passed.
- `gentle-ai review mode status` was unavailable because the command is not installed; no receipt-driven review was started.
- Engram mirror write is pending: `engram save` could not acquire `/home/luissagnay/.engram/.instance-id.lock` due the read-only filesystem. Local task record is current.
- No commit created: several implementation files contain pre-existing uncommitted catalog pricing/UI work, so the changes are not isolated for a safe work-unit commit yet.
- Forecast: approximately 180 authored changed lines, excluding generated files.
- Delivery strategy: ask-on-risk (default); receipt-driven development status not yet checked.

## Next step
Resynchronize the Engram mirror and create a work-unit commit once the overlapping catalog changes can be safely isolated. Then resume ordinary delivery policy.
