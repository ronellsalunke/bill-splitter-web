# Effect v4.2.1 patterns (verified against `repos/effect`)

Source of truth: `repos/effect` (`effect@4.2.1`), `repos/effect/LLMS.md`, and `repos/effect/packages/effect/SCHEMA.md`. Always verify edge cases directly in `repos/effect/packages/effect/src/`.

## 1. Schema and branded types (`effect`)

- `Schema.Int` (`Schema.ts`) and `Schema.NonEmptyString` exist directly.
- Checks use `.check(...)`: `Schema.isNonEmpty()`, `Schema.isGreaterThanOrEqualTo(0)`, `Schema.isBetween({ minimum, maximum })`.
- Branded types use `Schema.brand("Paise")` and expose `.make(value)` or `Schema.decodeUnknownSync(Paise)(input)`:

```ts
import { Schema } from "effect";

export const Paise = Schema.Int.pipe(
  Schema.check(Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("Paise")
);
export type Paise = typeof Paise.Type;

const zero = Paise.make(0);
```

- **Bidirectional transforms (`Schema.decodeTo` + `SchemaTransformation`):** `Schema.transform` and `Schema.transformOrFail` do not exist in Effect v4. Use `Schema.decodeTo` with `SchemaTransformation.transform` (pure sync) or `SchemaTransformation.transformEffect` / `SchemaTransformation.transformOrFail` (verify exact helper in `repos/effect/packages/effect/src/SchemaTransformation.ts`).
- **Standard Schema V1 (TanStack Form / TanStack Router):** `Schema.toStandardSchemaV1(schema)` returns `StandardSchemaV1<S["Encoded"], S["Type"]> & S` (requires `R = never`).
- **Decode / encode helpers:** `Schema.decodeUnknownSync`, `Schema.decodeUnknownEffect`, `Schema.decodeUnknownOption`, `Schema.decodeUnknownExit`, `Schema.encodeSync`, `Schema.fromJsonString`.

## 2. Errors and matching (`effect`)

- Tagged errors: `Data.TaggedError("MyError")<{ readonly message: string }>` or `Schema.TaggedError<MyError>()("MyError", { message: Schema.String })`.
- Always `return yield* new MyError(...)` inside `Effect.gen` / `Effect.fn` so TypeScript narrows control flow.
- Handle errors with `Effect.catchTag`, `Effect.catchTags`, and `Match.value(err).pipe(Match.tag(...), Match.exhaustive)`.

## 3. Config and ConfigProvider (`effect`)

- Config constructors are PascalCase in v4.2.1: `Config.String("KEY")`, `Config.Boolean("KEY")`, `Config.withDefault(...)`, `Config.map(...)`.
- `ConfigProvider.fromJson` does not exist in v4.2.1; use `ConfigProvider.fromUnknown(import.meta.env)` with `ConfigProvider.layer(provider)`.

## 4. Services, Layers, and ManagedRuntime (`effect`)

- Define services with `Context.Service` (not `Context.Tag`):

```ts
import { Context, Effect, Layer } from "effect";

export class OcrService extends Context.Service<
  OcrService,
  {
    readonly uploadReceipt: (
      file: File
    ) => Effect.Effect<OCRBillDraft, OcrError>;
  }
>()("bill-splitter/effect/OcrService") {}
```

- Compose with `Layer.effect`, `Layer.succeed`, `Layer.unwrap`, `Layer.provide`, `Layer.provideMerge`, `Layer.mergeAll`.
- Run at the React edge with `ManagedRuntime.make(AppLayer)` and `runtime.runPromise(effect, { signal })`.
- Prefer `Effect.fn("name")` for traced functions and `Effect.fnUntraced` for untraced helpers rather than functions that only return `Effect.gen`.

## 5. HTTP Client (`effect/http`)

- Import from `"effect/http"`: `FetchHttpClient`, `HttpClient`, `HttpClientRequest`, `HttpClientResponse`.
- Build multipart requests with `HttpClientRequest.post(url)` and `HttpClientRequest.bodyFormData(formData)`.
- Decode JSON responses with `HttpClientResponse.schemaBodyJson(MySchema)`.
- Provide `FetchHttpClient.layer` for browser `fetch`.
- `Effect.timeout("60 seconds")` produces `Cause.TimeoutError` (`_tag: "TimeoutError"`, not `TimeoutException`).

## 6. Resource safety (`effect`)

- Use `Effect.scoped(Effect.gen(...))` with `Effect.acquireRelease(acquire, release)` for `ImageBitmap` cleanup (`bitmap.close()`).

## 7. Formal property-based verification (`effect/Arbitrary`)

- `effect/testing/FastCheck` and `Schema.toArbitrary` were removed in Effect v4.
- Use native `effect/Arbitrary`:
  - `import * as Arbitrary from "effect/Arbitrary"`
  - `Arbitrary.schema(MySchema)`
  - `Arbitrary.checkEffect(arb, predicate, { runs: 200, seed: 42 })`
  - `Arbitrary.sampleEffect(arb, { count: 20, seed: 42 })`
- Check exact `Arbitrary.ts` API in `repos/effect/packages/effect/src/Arbitrary.ts` for combinators (`Arbitrary.int`, `Arbitrary.string`, `Arbitrary.array`, `Arbitrary.struct`, etc.).
