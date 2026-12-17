import { Context, Effect, Layer, Option, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

import { OCRBillResponseToDraft, Paise } from "@/domain/schemas";
import type { OCRBillDraft } from "@/domain/schemas";
import { AppConfig, UseMockApiConfig } from "@/effect/config";
import {
  OcrHttpError,
  OcrNetworkError,
  OcrParseError,
  OcrTimeoutError,
} from "@/effect/errors";
import type { OcrError } from "@/effect/errors";
import { preprocessReceiptImage } from "@/effect/image";

const OCR_TIMEOUT = "60 seconds" as const;
const MAX_ERROR_SNIPPET_LENGTH = 200;

export interface ReceiptScanResult {
  readonly draft: OCRBillDraft;
  readonly previewFile: File;
}

const FastApiValidationItemSchema = Schema.Struct({
  msg: Schema.optionalKey(Schema.String),
});

const ApiErrorDetailSchema = Schema.Struct({
  detail: Schema.Union([
    Schema.String,
    Schema.Array(FastApiValidationItemSchema),
  ]),
});

const ApiErrorJsonSchema = Schema.fromJsonString(ApiErrorDetailSchema);
const decodeApiErrorDetail = Schema.decodeUnknownOption(ApiErrorJsonSchema);
const decodeOcrResponse = HttpClientResponse.schemaBodyJson(
  OCRBillResponseToDraft
);

const extractHttpErrorMessage = (status: number, bodyText: string): string => {
  const decoded = decodeApiErrorDetail(bodyText);
  if (Option.isSome(decoded)) {
    const { detail } = decoded.value;
    if (typeof detail === "string") {
      const trimmed = detail.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    } else {
      const messages = detail
        .map((item) => item.msg?.trim() ?? "")
        .filter((msg) => msg.length > 0);
      if (messages.length > 0) {
        return messages.join("; ");
      }
    }
  }

  const trimmed = bodyText.trim();
  if (trimmed.length > 0 && !/^\s*</u.test(trimmed)) {
    return trimmed.slice(0, MAX_ERROR_SNIPPET_LENGTH);
  }

  return `HTTP ${status}`;
};

export class OcrService extends Context.Service<
  OcrService,
  {
    readonly scanReceipt: (
      file: File
    ) => Effect.Effect<ReceiptScanResult, OcrError>;
    readonly uploadReceipt: (
      file: File
    ) => Effect.Effect<OCRBillDraft, OcrError>;
  }
>()("bill-splitter/effect/OcrService") {}

export const OcrServiceLive = Layer.effect(
  OcrService,
  Effect.gen(function* makeOcrServiceLive() {
    const client = yield* HttpClient.HttpClient;
    const { apiBaseUrl } = yield* AppConfig;

    const scanReceipt = Effect.fn("OcrServiceLive.scanReceipt")(
      function* scanReceipt(
        file: File
      ): Effect.fn.Return<ReceiptScanResult, OcrError> {
        const prepared = yield* preprocessReceiptImage(file);

        const formData = new FormData();
        formData.append("file", prepared.file, prepared.file.name);

        const request = HttpClientRequest.post(`${apiBaseUrl}/bills/ocr`).pipe(
          HttpClientRequest.bodyFormData(formData)
        );

        const executeAndDecode = Effect.gen(function* sendOcrRequest() {
          const response = yield* client.execute(request).pipe(
            Effect.mapError(
              (cause) =>
                new OcrNetworkError({
                  cause,
                  message: cause.message,
                })
            )
          );

          if (response.status >= 200 && response.status < 300) {
            // Read and cache response text first so body-stream transport drops
            // map to OcrNetworkError before schemaBodyJson decodes the cached text.
            yield* response.text.pipe(
              Effect.mapError(
                (cause) =>
                  new OcrNetworkError({
                    cause,
                    message: cause.message,
                  })
              )
            );

            return yield* decodeOcrResponse(response).pipe(
              Effect.mapError(
                (cause) =>
                  new OcrParseError({
                    cause,
                    message: "Failed to decode OCR response payload",
                  })
              )
            );
          }

          const bodyText = yield* response.text.pipe(
            Effect.orElseSucceed(() => "")
          );
          return yield* new OcrHttpError({
            message: extractHttpErrorMessage(response.status, bodyText),
            status: response.status,
          });
        });

        const draft = yield* executeAndDecode.pipe(
          Effect.timeout(OCR_TIMEOUT),
          Effect.catchTag(
            "TimeoutError",
            () =>
              new OcrTimeoutError({
                message: "Receipt scan timed out after 60 seconds",
              })
          )
        );

        return { draft, previewFile: prepared.file };
      }
    );

    const uploadReceipt = (file: File) =>
      scanReceipt(file).pipe(Effect.map((result) => result.draft));

    return { scanReceipt, uploadReceipt };
  })
);

const MOCK_OCR_DRAFT: OCRBillDraft = {
  amountPaidPaise: Paise.make(78_750),
  items: [
    {
      name: "Margherita Pizza",
      quantity: 1,
      unitPricePaise: Paise.make(42_000),
    },
    {
      name: "Iced Latte",
      quantity: 2,
      unitPricePaise: Paise.make(16_500),
    },
  ],
  serviceCharge: 0,
  taxRate: 0.05,
};

const scanMockReceipt = Effect.fn("OcrServiceMock.scanReceipt")(
  function* scanMockReceipt(
    file: File
  ): Effect.fn.Return<ReceiptScanResult, OcrError> {
    const prepared = yield* preprocessReceiptImage(file);
    yield* Effect.sleep("400 millis");
    return { draft: MOCK_OCR_DRAFT, previewFile: prepared.file };
  }
);

export const OcrServiceMock = Layer.succeed(OcrService, {
  scanReceipt: scanMockReceipt,
  uploadReceipt: (file: File) =>
    scanMockReceipt(file).pipe(Effect.map((result) => result.draft)),
});

export const OcrServiceLayer = Layer.unwrap(
  Effect.gen(function* selectOcrServiceLayer() {
    const useMockApi = yield* UseMockApiConfig;
    return useMockApi ? OcrServiceMock : OcrServiceLive;
  })
);
