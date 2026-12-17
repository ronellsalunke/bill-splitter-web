import { Effect, Layer, ManagedRuntime } from "effect";
import { FetchHttpClient } from "effect/http";

import type { OCRBillDraft } from "@/domain/schemas";
import { EnvConfigProviderLayer } from "@/effect/config";
import { OcrService, OcrServiceLayer } from "@/effect/ocr-service";
import type { ReceiptScanResult } from "@/effect/ocr-service";

export const AppLayer = OcrServiceLayer.pipe(
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(EnvConfigProviderLayer)
);

export const appRuntime = ManagedRuntime.make(AppLayer);

export const runUploadReceipt = async (
  file: File,
  signal?: AbortSignal
): Promise<OCRBillDraft> => {
  const program = Effect.gen(function* runOcrUpload() {
    const ocrService = yield* OcrService;
    return yield* ocrService.uploadReceipt(file);
  });

  return await appRuntime.runPromise(program, { signal });
};

export const runScanReceipt = async (
  file: File,
  signal?: AbortSignal
): Promise<ReceiptScanResult> => {
  const program = Effect.gen(function* runOcrScan() {
    const ocrService = yield* OcrService;
    return yield* ocrService.scanReceipt(file);
  });

  return await appRuntime.runPromise(program, { signal });
};
