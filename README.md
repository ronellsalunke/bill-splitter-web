# Bill Splitter Web

Bill Splitter Web splits group expenses across one or more bills in the browser. The split engine calculates settlements locally in branded integer `Paise`. The receipt scanner calls a managed OCR service to pre-fill bill fields.

## Local setup

1. Install dependencies with Bun:

   ```sh
   bun install
   ```

2. Copy `.env.example` to `.env` only when overriding defaults. Set `VITE_USE_MOCK_API=true` to run offline against `OcrServiceMock`.

3. Start the dev server:

   ```sh
   bun run dev
   ```

See `package.json` for build, test, typecheck, lint, and format scripts.

## OCR proxy and health check

The managed OCR service enforces origin restrictions. Vite proxies `/api` to `https://bill-splitter.ksdfg.dev` in `dev` and `preview` modes. Production deployments must proxy `/api` to the same upstream origin.

Check upstream OCR service health:

```sh
curl https://bill-splitter.ksdfg.dev/api/v1/health/
# Expected: {"status":"healthy"}
```
