# Bill Splitter Web

## References

- Effect v4 source of truth: `repos/effect/LLMS.md` and `repos/effect/packages/effect/`. Treat `repos/**` as read-only; never edit files under `repos/`.

## Invariants

- Use Bun (`bun` / `bunx`, `bun.lock`) exclusively.
- Manage `src/components/ui/*` with `bunx --bun shadcn` (Base UI `render` prop).
- Represent all domain money amounts in branded integer `Paise` or `SignedPaise` (`src/domain/schemas.ts`).
