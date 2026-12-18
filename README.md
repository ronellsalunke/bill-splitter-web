# Bill Splitter Web

A modern frontend for [bill-splitter](https://github.com/ksdfg/bill-splitter).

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

The managed OCR service enforces origin restrictions. Vite proxies `/api` to `https://bill-splitter.ksdfg.dev` in `dev` and `preview` modes. In production on Cloudflare Workers, `wrangler.jsonc` and `worker/index.ts` proxy `/api/*` to the same upstream origin and serve SPA fallback routes from `./dist`.

Check upstream OCR service health:

```sh
curl https://bill-splitter.ksdfg.dev/api/v1/health/
# Expected: {"status":"healthy"}
```
