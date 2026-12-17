# Bill Splitter Web

Bill Splitter Web splits group outing expenses across one or more bills directly in the browser.

The split engine calculates settlements locally with branded integer minor units (`Paise`).

The receipt scanner calls the managed OCR service to pre-fill bill fields.

## Stack versions

| Layer | Package | Installed version |
| --- | --- | --- |
| Build & runtime | `vite` / `typescript` | `8.4.4` / `7.0.2` |
| UI framework | `react` / `react-dom` / `babel-plugin-react-compiler` | `19.3.1` / `19.3.1` / `1.0.0` |
| Core runtime | `effect` | `4.2.1` |
| Routing | `@tanstack/react-router` / `@tanstack/router-plugin` | `1.171.0` / `1.170.1` |
| Forms & mutations | `@tanstack/react-form` / `@tanstack/react-query` | `1.33.6` / `5.108.8` |
| State | `zustand` | `5.1.0` |
| Styling & primitives | `tailwindcss` / `@base-ui/react` / `shadcn` / `lucide-react` | `4.3.5` / `1.9.0` / `4.24.1` / `1.94.0` |
| Theming & toasts | `next-themes` / `sonner` | `0.4.6` / `2.0.8` |
| Linting & formatting | `ultracite` / `@cloudflare/oxlint-config` / `oxlint` / `oxfmt` | `8.3.2` / `0.3.0` / `1.98.0` / `0.83.0` |
| Testing | `vitest` / `@testing-library/react` / `@testing-library/user-event` / `@testing-library/jest-dom` / `jsdom` | `5.1.2` / `16.3.3` / `14.6.15` / `8.0.0` / `26.1.0` |

## Architecture summary

- **Effect v4.2.1 modules (`src/effect/`):**
  - `config.ts` loads `VITE_API_BASE_URL` and `VITE_USE_MOCK_API` through `Config` and `ConfigProvider.fromUnknown(import.meta.env)`.
  - `errors.ts` defines tagged errors (`Data.TaggedError`) and formats them exhaustively with `Match.tag`.
  - `image.ts` validates image files, decodes `ImageBitmap` with `Effect.acquireRelease` cleanup, and downscales oversized photos to WebP or JPEG.
  - `ocr-service.ts` defines `OcrService` (`Context.Service`), `OcrServiceLive` (`effect/http` + 60-second timeout), `OcrServiceMock`, and `OcrServiceLayer`.
  - `runtime.ts` composes `AppLayer` into a `ManagedRuntime` that bridges Effect fibers and `AbortSignal` into React.
  - `share.ts` formats settlement text and wraps Web Share with a clipboard fallback.
- **Client-side `Paise` split engine (`src/domain/`):**
  - `schemas.ts` defines branded integer `Paise` (`Schema.Int` + `Schema.brand("Paise")`), domain models, wire OCR schemas, and bidirectional form transforms (`BillFormToDomain`).
  - `split-engine.ts` allocates every bill proportionally with `BigInt` Largest Remainder arithmetic and settles net balances with a greedy algorithm.
  - `split-engine.test.ts` verifies mathematical invariants with `effect/Arbitrary` property tests alongside deterministic vectors.
- **Routing, forms, and queries (`src/routes/`, `src/components/`):**
  - TanStack Router manages `/`, `/bills/new`, `/bills/$billId/edit`, and `/results` with pre-render `beforeLoad` guards.
  - TanStack Form validates string-buffered inputs directly with Effect Standard Schema V1 (`Schema.toStandardSchemaV1`).
  - TanStack Query runs receipt OCR mutations (`retry: 0`) through the Effect `ManagedRuntime`.
- **Schema-validated persistence (`src/stores/bills-store.ts`):**
  - Zustand `persist` stores `bills` only in `localStorage` and decodes rehydrated payloads through Effect `Schema`.
  - Settlement plans always derive synchronously from `bills`.
- **Managed OCR proxy (`vite.config.ts`):**
  - Browser code sends relative requests to `/api/v1/bills/ocr`.
  - Vite proxies `/api` to `https://bill-splitter.ksdfg.dev` in both `dev` and `preview` modes to satisfy origin restrictions.

## Local setup

1. Install Bun (`1.4+`).
2. Install dependencies:

   ```sh
   bun install
   ```

3. Copy the environment template when customizing local defaults:

   ```sh
   cp .env.example .env
   ```

   `.env.example` sets:

   ```dotenv
   VITE_API_BASE_URL=/api/v1
   VITE_USE_MOCK_API=false
   ```

   Set `VITE_USE_MOCK_API=true` to use `OcrServiceMock` without calling the remote OCR service.

4. Start the development server:

   ```sh
   bun run dev
   ```

## Verification commands

```sh
bun run dev          # Start Vite dev server on :5173 with /api proxy
bun run typecheck    # Run tsc -b across app and node configs
bun run lint         # Run type-aware Oxlint (Ultracite + Cloudflare rules)
bun run format:check # Check formatting with Oxfmt
bun run format       # Format all files with Oxfmt
bun run test         # Run Vitest unit, property, Layer, and component tests
bun run build        # Build the production bundle
bun run preview      # Preview the production build with /api proxy
```

Check the managed OCR service health from a terminal:

```sh
curl https://bill-splitter.ksdfg.dev/api/v1/health/
# Expected: {"status":"healthy"}
```
