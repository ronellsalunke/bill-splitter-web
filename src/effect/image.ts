import { Effect } from "effect";

import {
  ImageDecodeError,
  ImageTooLargeError,
  InvalidImageTypeError,
} from "@/effect/errors";

export const MAX_RAW_IMAGE_BYTES = 25 * 1024 * 1024;
export const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1600;
const COMPRESSION_QUALITY = 0.85;

const WEB_SAFE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export interface PreprocessedImage {
  readonly file: File;
  readonly width: number;
  readonly height: number;
}

export type ImagePreprocessError =
  | InvalidImageTypeError
  | ImageTooLargeError
  | ImageDecodeError;

export const validateReceiptImageFile = Effect.fn(
  "image.validateReceiptImageFile"
)(function* validateReceiptImageFile(file: File) {
  if (!file.type.startsWith("image/")) {
    return yield* new InvalidImageTypeError({
      message: `Unsupported file type: ${file.type || "unknown"}`,
      mimeType: file.type,
    });
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return yield* new ImageTooLargeError({
      maxBytes: MAX_RAW_IMAGE_BYTES,
      message: `Image exceeds raw file limit of ${MAX_RAW_IMAGE_BYTES} bytes`,
      sizeBytes: file.size,
    });
  }

  return file;
});

const computeTargetDimensions = (
  width: number,
  height: number
): { readonly width: number; readonly height: number } => {
  const longestEdge = Math.max(width, height);
  if (longestEdge <= MAX_IMAGE_DIMENSION) {
    return { height, width };
  }
  const scale = MAX_IMAGE_DIMENSION / longestEdge;
  return {
    height: Math.max(1, Math.round(height * scale)),
    width: Math.max(1, Math.round(width * scale)),
  };
};

const buildCompressedFileName = (originalName: string, mimeType: string) => {
  const baseName = originalName.replace(/\.[^.]+$/u, "").trim() || "receipt";
  const ext = mimeType === "image/webp" ? "webp" : "jpg";
  return `${baseName}.${ext}`;
};

const encodeWithOffscreenCanvas = async (
  bitmap: ImageBitmap,
  width: number,
  height: number
): Promise<Blob> => {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to acquire 2D OffscreenCanvas context");
  }
  context.drawImage(bitmap, 0, 0, width, height);

  try {
    const webpBlob = await canvas.convertToBlob({
      quality: COMPRESSION_QUALITY,
      type: "image/webp",
    });
    if (webpBlob.type === "image/webp" && webpBlob.size > 0) {
      return webpBlob;
    }
  } catch {
    // Fallback to JPEG when WebP encoding is unavailable
  }

  const jpegBlob = await canvas.convertToBlob({
    quality: COMPRESSION_QUALITY,
    type: "image/jpeg",
  });
  if (jpegBlob.size === 0) {
    throw new Error("Compressed image output was empty");
  }
  return jpegBlob;
};

const canvasToBlobEffect = (
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Effect.Effect<Blob | null> =>
  Effect.callback((resume) => {
    canvas.toBlob(
      (blob) => {
        resume(Effect.succeed(blob));
      },
      mimeType,
      quality
    );
  });

const encodeWithHtmlCanvasEffect = (
  bitmap: ImageBitmap,
  width: number,
  height: number
): Effect.Effect<Blob, ImageDecodeError> =>
  Effect.gen(function* encodeHtmlCanvas() {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      return yield* new ImageDecodeError({
        message: "Unable to acquire 2D canvas context",
      });
    }
    context.drawImage(bitmap, 0, 0, width, height);

    const webpBlob = yield* canvasToBlobEffect(
      canvas,
      "image/webp",
      COMPRESSION_QUALITY
    );
    if (webpBlob && webpBlob.type === "image/webp" && webpBlob.size > 0) {
      return webpBlob;
    }

    const jpegBlob = yield* canvasToBlobEffect(
      canvas,
      "image/jpeg",
      COMPRESSION_QUALITY
    );
    if (!jpegBlob || jpegBlob.size === 0) {
      return yield* new ImageDecodeError({
        message: "Compressed image output was empty",
      });
    }
    return jpegBlob;
  });

const renderCompressedBlob = (
  bitmap: ImageBitmap,
  width: number,
  height: number
): Effect.Effect<Blob, ImageDecodeError> => {
  if (typeof OffscreenCanvas === "undefined") {
    return encodeWithHtmlCanvasEffect(bitmap, width, height);
  }

  return Effect.tryPromise({
    catch: (cause) =>
      new ImageDecodeError({
        cause,
        message: "Failed to compress receipt image",
      }),
    try: async () => await encodeWithOffscreenCanvas(bitmap, width, height),
  });
};

const acquireBitmap = (file: File) =>
  Effect.acquireRelease(
    Effect.tryPromise({
      catch: (cause) =>
        new ImageDecodeError({
          cause,
          message: "Failed to decode receipt image",
        }),
      try: async () => await createImageBitmap(file),
    }),
    (bitmap) =>
      Effect.sync(() => {
        bitmap.close();
      })
  );

export const preprocessReceiptImage = (
  file: File
): Effect.Effect<PreprocessedImage, ImagePreprocessError> =>
  Effect.scoped(
    Effect.gen(function* preprocess() {
      yield* validateReceiptImageFile(file);

      const bitmap = yield* acquireBitmap(file);
      const { height, width } = computeTargetDimensions(
        bitmap.width,
        bitmap.height
      );

      const needsResize = width !== bitmap.width || height !== bitmap.height;
      const needsReencode =
        needsResize ||
        file.size > MAX_UPLOAD_IMAGE_BYTES ||
        !WEB_SAFE_MIME_TYPES.has(file.type);

      if (!needsReencode) {
        return {
          file,
          height: bitmap.height,
          width: bitmap.width,
        };
      }

      const blob = yield* renderCompressedBlob(bitmap, width, height);
      if (blob.size > MAX_UPLOAD_IMAGE_BYTES) {
        return yield* new ImageTooLargeError({
          maxBytes: MAX_UPLOAD_IMAGE_BYTES,
          message: `Compressed image exceeds upload cap of ${MAX_UPLOAD_IMAGE_BYTES} bytes`,
          sizeBytes: blob.size,
        });
      }

      const outputMimeType = blob.type || "image/jpeg";
      const outputFile = new File(
        [blob],
        buildCompressedFileName(file.name, outputMimeType),
        {
          lastModified: Date.now(),
          type: outputMimeType,
        }
      );

      return {
        file: outputFile,
        height,
        width,
      };
    })
  );
