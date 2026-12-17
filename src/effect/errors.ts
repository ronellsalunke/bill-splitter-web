/* oxlint-disable max-classes-per-file */
import { Data, Match } from "effect";

export class ShareError extends Data.TaggedError("ShareError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class InvalidImageTypeError extends Data.TaggedError(
  "InvalidImageTypeError"
)<{
  readonly mimeType: string;
  readonly message: string;
}> {}

export class ImageTooLargeError extends Data.TaggedError("ImageTooLargeError")<{
  readonly sizeBytes: number;
  readonly maxBytes: number;
  readonly message: string;
}> {}

export class ImageDecodeError extends Data.TaggedError("ImageDecodeError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class OcrTimeoutError extends Data.TaggedError("OcrTimeoutError")<{
  readonly message: string;
}> {}

export class OcrHttpError extends Data.TaggedError("OcrHttpError")<{
  readonly status: number;
  readonly message: string;
}> {}

export class OcrNetworkError extends Data.TaggedError("OcrNetworkError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class OcrParseError extends Data.TaggedError("OcrParseError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export type OcrError =
  | InvalidImageTypeError
  | ImageTooLargeError
  | ImageDecodeError
  | OcrTimeoutError
  | OcrHttpError
  | OcrNetworkError
  | OcrParseError;

const OCR_ERROR_TAGS = new Set<string>([
  "InvalidImageTypeError",
  "ImageTooLargeError",
  "ImageDecodeError",
  "OcrTimeoutError",
  "OcrHttpError",
  "OcrNetworkError",
  "OcrParseError",
]);

export const isOcrError = (value: unknown): value is OcrError =>
  typeof value === "object" &&
  value !== null &&
  "_tag" in value &&
  typeof value._tag === "string" &&
  OCR_ERROR_TAGS.has(value._tag);

const formatMegabytes = (bytes: number): string => {
  const mb = bytes / (1024 * 1024);
  return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
};

export const formatOcrErrorMessage = (error: OcrError): string =>
  Match.value(error).pipe(
    Match.tag("InvalidImageTypeError", (invalidTypeError) =>
      invalidTypeError.mimeType.length > 0
        ? `Unsupported file type (${invalidTypeError.mimeType}). Select an image file.`
        : "Unsupported file type. Select an image file."
    ),
    Match.tag(
      "ImageTooLargeError",
      (tooLargeError) =>
        `Image is too large (${formatMegabytes(tooLargeError.sizeBytes)}). Maximum allowed size is ${formatMegabytes(tooLargeError.maxBytes)}.`
    ),
    Match.tag(
      "ImageDecodeError",
      () => "Unable to read this image. Try another photo or format."
    ),
    Match.tag(
      "OcrTimeoutError",
      () => "Receipt scan timed out. Try again or enter details manually."
    ),
    Match.tag("OcrHttpError", (httpError) => {
      if (httpError.status === 413) {
        return "Receipt image is too large for the server. Try a smaller photo.";
      }
      if (httpError.status >= 500) {
        return `Receipt scanner is temporarily unavailable (HTTP ${httpError.status}). Try again shortly.`;
      }
      return httpError.message.length > 0
        ? `Receipt scan failed (${httpError.status}): ${httpError.message}`
        : `Receipt scan failed (HTTP ${httpError.status}).`;
    }),
    Match.tag(
      "OcrNetworkError",
      () => "Network error while scanning receipt. Check your connection."
    ),
    Match.tag(
      "OcrParseError",
      () =>
        "Could not parse the scanned receipt response. Enter details manually."
    ),
    Match.exhaustive
  );
