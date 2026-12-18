import { Cause, ConfigProvider, Effect, Exit, Layer, Option } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import type { HttpClientRequest } from "effect/http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Paise } from "@/domain/schemas";
import {
  OcrService,
  OcrServiceLayer,
  OcrServiceLive,
} from "@/effect/ocr-service";

interface CapturedRequest {
  readonly file: FormDataEntryValue | null;
  readonly method: string;
  readonly url: string;
}

interface TestEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_USE_MOCK_API?: string | boolean;
}

const createReceiptFile = (
  name = "receipt.jpg",
  type = "image/jpeg",
  content = "fake-image-bytes"
): File => new File([content], name, { type });

const createMockBitmap = (width = 800, height = 600): ImageBitmap => ({
  close: () => {
    // noop stub
  },
  height,
  width,
});

const makeMockHttpClientLayer = (
  handler: (
    request: HttpClientRequest.HttpClientRequest
  ) => Effect.Effect<HttpClientResponse.HttpClientResponse>
) => Layer.succeed(HttpClient.HttpClient, HttpClient.make(handler));

const makeConfigLayer = (env: TestEnv = {}) =>
  ConfigProvider.layer(ConfigProvider.fromUnknown(env));

const runScanWithLive = async (
  file: File,
  handler: (
    request: HttpClientRequest.HttpClientRequest
  ) => Effect.Effect<HttpClientResponse.HttpClientResponse>,
  env: TestEnv = {}
) => {
  const layer = OcrServiceLive.pipe(
    Layer.provide(makeMockHttpClientLayer(handler)),
    Layer.provide(makeConfigLayer(env))
  );

  const program = Effect.gen(function* runScan() {
    const service = yield* OcrService;
    return yield* service.scanReceipt(file);
  }).pipe(Effect.provide(layer));

  return await Effect.runPromiseExit(program);
};

describe("OcrService (Effect Layer)", () => {
  beforeEach(() => {
    const bitmap = createMockBitmap(800, 600);
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => await Promise.resolve(bitmap))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("decodes a valid 200 OK OCR JSON payload into branded Paise and sends multipart file", async () => {
    const captured: Array<CapturedRequest> = [];

    const exit = await runScanWithLive(createReceiptFile(), (request) => {
      const fileEntry =
        request.body._tag === "FormData"
          ? request.body.formData.get("file")
          : null;
      captured.push({
        file: fileEntry,
        method: request.method,
        url: request.url,
      });

      return Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          Response.json(
            {
              amount_paid: 189,
              items: [{ name: "Latte", price: 180, quantity: 1 }],
              service_charge: 0,
              tax_rate: 0.05,
            },
            { status: 200 }
          )
        )
      );
    });

    expect(Exit.isSuccess(exit)).toBe(true);
    if (Exit.isSuccess(exit)) {
      expect(exit.value.draft).toEqual({
        amountPaidPaise: Paise.make(18_900),
        items: [
          {
            name: "Latte",
            quantity: 1,
            unitPricePaise: Paise.make(18_000),
          },
        ],
        serviceCharge: 0,
        taxRate: 0.05,
      });
      expect(exit.value.previewFile).toBeInstanceOf(File);
    }

    expect(captured).toHaveLength(1);
    expect(captured[0]?.method).toBe("POST");
    expect(captured[0]?.url).toBe("/api/v1/bills/ocr");
    expect(captured[0]?.file).toBeInstanceOf(File);
  });

  it.each([
    {
      expectedMessage: "Unsupported receipt format",
      expectedStatus: 400,
      makeResponse: () =>
        Response.json(
          { detail: "Unsupported receipt format" },
          { status: 400 }
        ),
      scenario: "400 JSON string detail",
    },
    {
      expectedMessage: "field required; invalid image payload",
      expectedStatus: 422,
      makeResponse: () =>
        Response.json(
          {
            detail: [
              { msg: "field required" },
              { msg: "invalid image payload" },
            ],
          },
          { status: 422 }
        ),
      scenario: "422 FastAPI validation detail array",
    },
    {
      expectedMessage: "HTTP 502",
      expectedStatus: 502,
      makeResponse: () =>
        new Response("<html><body><h1>502 Bad Gateway</h1></body></html>", {
          headers: { "content-type": "text/html" },
          status: 502,
        }),
      scenario: "502 HTML gateway error",
    },
    {
      expectedMessage: "Request Entity Too Large",
      expectedStatus: 413,
      makeResponse: () =>
        new Response("Request Entity Too Large", {
          headers: { "content-type": "text/plain" },
          status: 413,
        }),
      scenario: "413 plain-text gateway error",
    },
  ])(
    "maps non-2xx $scenario to OcrHttpError",
    async ({ expectedMessage, expectedStatus, makeResponse }) => {
      const exit = await runScanWithLive(createReceiptFile(), (request) =>
        Effect.succeed(HttpClientResponse.fromWeb(request, makeResponse()))
      );

      expect(Exit.isFailure(exit)).toBe(true);
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause);
        expect(Option.isSome(error)).toBe(true);
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("OcrHttpError");
          if (error.value._tag === "OcrHttpError") {
            expect(error.value.status).toBe(expectedStatus);
            expect(error.value.message).toBe(expectedMessage);
          }
        }
      }
    }
  );

  it.each([
    {
      makeResponse: () =>
        new Response("not-valid-json", {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      scenario: "malformed JSON",
    },
    {
      makeResponse: () =>
        Response.json(
          {
            amount_paid: -10,
            items: "wrong-type",
            service_charge: 0,
            tax_rate: 0,
          },
          { status: 200 }
        ),
      scenario: "schema mismatch",
    },
  ])("maps 200 OK $scenario to OcrParseError", async ({ makeResponse }) => {
    const exit = await runScanWithLive(createReceiptFile(), (request) =>
      Effect.succeed(HttpClientResponse.fromWeb(request, makeResponse()))
    );

    expect(Exit.isFailure(exit)).toBe(true);
    if (Exit.isFailure(exit)) {
      const error = Cause.findErrorOption(exit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("OcrParseError");
      }
    }
  });

  it("fails fast with InvalidImageTypeError for non-image MIME types without calling HTTP", async () => {
    const httpSpy = vi.fn((request: HttpClientRequest.HttpClientRequest) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(request, Response.json({}, { status: 200 }))
      )
    );

    const exit = await runScanWithLive(
      createReceiptFile("notes.txt", "text/plain", "hello"),
      httpSpy
    );

    expect(Exit.isFailure(exit)).toBe(true);
    if (Exit.isFailure(exit)) {
      const error = Cause.findErrorOption(exit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("InvalidImageTypeError");
      }
    }
    expect(httpSpy).not.toHaveBeenCalled();
  });

  it("fails fast with ImageDecodeError without calling HTTP when image decoding fails", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => await Promise.reject(new Error("Corrupt image")))
    );

    const httpSpy = vi.fn((request: HttpClientRequest.HttpClientRequest) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(request, Response.json({}, { status: 200 }))
      )
    );

    const exit = await runScanWithLive(createReceiptFile(), httpSpy);

    expect(Exit.isFailure(exit)).toBe(true);
    if (Exit.isFailure(exit)) {
      const error = Cause.findErrorOption(exit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("ImageDecodeError");
      }
    }
    expect(httpSpy).not.toHaveBeenCalled();
  });

  it("selects OcrServiceMock when VITE_USE_MOCK_API is true without making HTTP calls", async () => {
    const httpSpy = vi.fn((request: HttpClientRequest.HttpClientRequest) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(request, Response.json({}, { status: 500 }))
      )
    );

    const layer = OcrServiceLayer.pipe(
      Layer.provide(makeMockHttpClientLayer(httpSpy)),
      Layer.provide(makeConfigLayer({ VITE_USE_MOCK_API: "true" }))
    );

    const program = Effect.gen(function* runMockScan() {
      const service = yield* OcrService;
      return yield* service.scanReceipt(createReceiptFile());
    }).pipe(Effect.provide(layer));

    const exit = await Effect.runPromiseExit(program);

    expect(Exit.isSuccess(exit)).toBe(true);
    if (Exit.isSuccess(exit)) {
      expect(exit.value.draft.amountPaidPaise).toBe(Paise.make(78_750));
      expect(exit.value.draft.items.length).toBeGreaterThan(0);
      expect(exit.value.previewFile).toBeInstanceOf(File);
    }
    expect(httpSpy).not.toHaveBeenCalled();
  });
});
