# Project Agent Instructions — Bill Splitter Web

## Specification

- Canonical product & technical spec: `/home/ronell/projects/StudyGuide/bill-splitter-modern-rewrite-spec-v2.md`
- Visual north-star reference screenshots (loose adaptation): `/mnt/c/Users/ronell/AndroidStudioProjects/bill_splitter_flutter/screenshots/porting_reference`

## Vendored Repositories

This project vendors external repositories under `repos/`.

- Use vendored repositories as read-only reference material when working with related libraries.
- Prefer examples and patterns from the vendored source code over generated guesses or web search results.
- Do not edit files under `repos/` unless explicitly asked.
- Do not import from `repos/` — application code must import from installed npm packages (`effect`, etc.).
- Exclude `repos/**` from TypeScript (`tsconfig*.json`), Oxlint (`oxlint.config.ts`), Oxfmt (`oxfmt.config.ts`), Vite, and Vitest.

### Effect v4 (`repos/effect`)

- Always read `repos/effect/LLMS.md` (if present) and inspect `repos/effect/packages/effect/src/` and tests before writing Effect code.
- Treat `repos/effect/` as the source of truth for idiomatic Effect v4.2.x APIs (`Schema`, `HttpClient` / `FetchHttpClient`, `Config`, `Layer`, `ManagedRuntime`, `Data.TaggedError`, `Brand`, `Match`, `Effect.timeout`, `Effect.acquireRelease`, `FastCheck` / `Arbitrary`).
- Refer to any curated notes under `agent-patterns/` when present.

## Tooling & Discipline

- Use **Bun** (`bun.lock`) exclusively. Never mix in `npm`/`npx` or commit `package-lock.json`.
- Never hand-edit `src/routeTree.gen.ts`.
- Treat `src/components/ui/*` as shadcn CLI-owned (`--base base`, Base UI `render` prop, no Radix `asChild`).
- Keep all domain money amounts in branded integer `Paise` (`Schema.Int` + `Schema.brand("Paise")`).
- Verification commands: `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run test`, `bun run build`.
