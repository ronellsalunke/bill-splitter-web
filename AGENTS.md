# Bill Splitter Web

## References

- Product & technical spec: `/home/ronell/projects/StudyGuide/bill-splitter-modern-rewrite-spec-v2.md`
- Visual reference screenshots (loose adaptation): `/mnt/c/Users/ronell/AndroidStudioProjects/bill_splitter_flutter/screenshots/porting_reference`
- Effect v4 source of truth: `repos/effect/LLMS.md` and `repos/effect/packages/effect/`. Treat `repos/**` as read-only; never edit files under `repos/`.

## Invariants

- Use Bun (`bun` / `bunx`, `bun.lock`) exclusively.
- Manage `src/components/ui/*` with `bunx --bun shadcn` (Base UI `render` prop).
- Represent all domain money amounts in branded integer `Paise` or `SignedPaise` (`src/domain/schemas.ts`).
