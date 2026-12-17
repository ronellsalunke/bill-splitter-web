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

const createMockBitmap = (width = 800, height = 600) => {
  const close = vi.fn<() => void>();
  const bitmap: ImageBitmap = {
    close,
    height,
    width,
  };
  return { bitmap, close };
};

const makeMockHttpClientLayer = (
  handler: (
    request: HttpClientRequest.HttpClientRequest
  ) => Effect.Effect<HttpClientResponse.HttpClientResponse>
) => Layer.succeed(HttpClient.HttpClient, HttpClient.make(handler));

const makeConfigLayer = (env: TestEnv = {}) =>
  ConfigProvider.layer(ConfigProvider.fromUnknown(env));

const runUploadWithLive = async (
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

  const program = Effect.gen(function* runUpload() {
    const service = yield* OcrService;
    return yield* service.uploadReceipt(file);
  }).pipe(Effect.provide(layer));

  return await Effect.runPromiseExit(program);
};

describe("OcrService (Effect Layer)", () => {
  let bitmapCloseSpy: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    const { bitmap, close } = createMockBitmap(800, 600);
    bitmapCloseSpy = close;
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

    const exit = await runUploadWithLive(createReceiptFile(), (request) => {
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
      expect(exit.value).toEqual({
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
    }

    expect(captured).toHaveLength(1);
    expect(captured[0]?.method).toBe("POST");
    expect(captured[0]?.url).toBe("/api/v1/bills/ocr");
    expect(captured[0]?.file).toBeInstanceOf(File);
    expect(bitmapCloseSpy).toHaveBeenCalledTimes(1);
  });

  it("accepts permissive 200 OK responses with empty items", async () => {
    const exit = await runUploadWithLive(createReceiptFile(), (request) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          Response.json(
            {
              amount_paid: 0,
              items: [],
              service_charge: 0,
              tax_rate: 0,
            },
            { status: 200 }
          )
        )
      )
    );

    expect(Exit.isSuccess(exit)).toBe(true);
    if (Exit.isSuccess(exit)) {
      expect(exit.value).toEqual({
        amountPaidPaise: Paise.make(0),
        items: [],
        serviceCharge: 0,
        taxRate: 0,
      });
    }
    expect(bitmapCloseSpy).toHaveBeenCalledTimes(1);
  });

  it("maps non-2xx JSON string detail and FastAPI validation detail array to OcrHttpError", async () => {
    const stringDetailExit = await runUploadWithLive(
      createReceiptFile(),
      (request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            Response.json(
              { detail: "Unsupported receipt format" },
              { status: 400 }
            )
          )
        )
    );

    expect(Exit.isFailure(stringDetailExit)).toBe(true);
    if (Exit.isFailure(stringDetailExit)) {
      const error = Cause.findErrorOption(stringDetailExit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("OcrHttpError");
        if (error.value._tag === "OcrHttpError") {
          expect(error.value.status).toBe(400);
          expect(error.value.message).toBe("Unsupported receipt format");
        }
      }
    }

    const arrayDetailExit = await runUploadWithLive(
      createReceiptFile(),
      (request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            Response.json(
              {
                detail: [
                  { msg: "field required" },
                  { msg: "invalid image payload" },
                ],
              },
              { status: 422 }
            )
          )
        )
    );

    expect(Exit.isFailure(arrayDetailExit)).toBe(true);
    if (Exit.isFailure(arrayDetailExit)) {
      const error = Cause.findErrorOption(arrayDetailExit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("OcrHttpError");
        if (error.value._tag === "OcrHttpError") {
          expect(error.value.status).toBe(422);
          expect(error.value.message).toBe(
            "field required; invalid image payload"
          );
        }
      }
    }
  });

  it("maps non-2xx HTML and plain-text gateway errors (502, 413) to OcrHttpError with fallback message", async () => {
    const htmlGatewayExit = await runUploadWithLive(
      createReceiptFile(),
      (request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response("<html><body><h1>502 Bad Gateway</h1></body></html>", {
              headers: { "content-type": "text/html" },
              status: 502,
            })
          )
        )
    );

    expect(Exit.isFailure(htmlGatewayExit)).toBe(true);
    if (Exit.isFailure(htmlGatewayExit)) {
      const error = Cause.findErrorOption(htmlGatewayExit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("OcrHttpError");
        if (error.value._tag === "OcrHttpError") {
          expect(error.value.status).toBe(502);
          expect(error.value.message).toBe("HTTP 502");
        }
      }
    }

    const plainTextExit = await runUploadWithLive(
      createReceiptFile(),
      (request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response("Request Entity Too Large", {
              headers: { "content-type": "text/plain" },
              status: 413,
            })
          )
        )
    );

    expect(Exit.isFailure(plainTextExit)).toBe(true);
    if (Exit.isFailure(plainTextExit)) {
      const error = Cause.findErrorOption(plainTextExit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("OcrHttpError");
        if (error.value._tag === "OcrHttpError") {
          expect(error.value.status).toBe(413);
          expect(error.value.message).toBe("Request Entity Too Large");
        }
      }
    }
  });

  it("maps 200 OK invalid JSON or schema mismatch to OcrParseError", async () => {
    const invalidJsonExit = await runUploadWithLive(
      createReceiptFile(),
      (request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response("not-valid-json", {
              headers: { "content-type": "application/json" },
              status: 200,
            })
          )
        )
    );

    expect(Exit.isFailure(invalidJsonExit)).toBe(true);
    if (Exit.isFailure(invalidJsonExit)) {
      const error = Cause.findErrorOption(invalidJsonExit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("OcrParseError");
      }
    }

    const invalidSchemaExit = await runUploadWithLive(
      createReceiptFile(),
      (request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            Response.json(
              {
                amount_paid: -10,
                items: "wrong-type",
                service_charge: 0,
                tax_rate: 0,
              },
              { status: 200 }
            )
          )
        )
    );

    expect(Exit.isFailure(invalidSchemaExit)).toBe(true);
    if (Exit.isFailure(invalidSchemaExit)) {
      const error = Cause.findErrorOption(invalidSchemaExit.cause);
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

    const exit = await runUploadWithLive(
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

  it("releases ImageBitmap via Effect.acquireRelease even when image compression fails", async () => {
    const { bitmap, close } = createMockBitmap(3200, 2400);
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => await Promise.resolve(bitmap))
    );
    vi.stubGlobal("OffscreenCanvas", undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(null);

    const httpSpy = vi.fn((request: HttpClientRequest.HttpClientRequest) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(request, Response.json({}, { status: 200 }))
      )
    );

    const exit = await runUploadWithLive(createReceiptFile(), httpSpy);

    expect(Exit.isFailure(exit)).toBe(true);
    if (Exit.isFailure(exit)) {
      const error = Cause.findErrorOption(exit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value._tag).toBe("ImageDecodeError");
      }
    }
    expect(close).toHaveBeenCalledTimes(1);
    expect(httpSpy).not.toHaveBeenCalled();
    getContextSpy.mockRestore();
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

    const program = Effect.gen(function* runMockUpload() {
      const service = yield* OcrService;
      return yield* service.uploadReceipt(createReceiptFile());
    }).pipe(Effect.provide(layer));

    const exit = await Effect.runPromiseExit(program);

    expect(Exit.isSuccess(exit)).toBe(true);
    if (Exit.isSuccess(exit)) {
      expect(exit.value.amountPaidPaise).toBe(Paise.make(78_750));
      expect(exit.value.items.length).toBeGreaterThan(0);
    }
    expect(httpSpy).not.toHaveBeenCalled();
    expect(bitmapCloseSpy).toHaveBeenCalledTimes(1);
  });
});
