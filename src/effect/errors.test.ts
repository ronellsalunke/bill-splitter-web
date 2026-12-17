import { describe, expect, it } from "vitest";

import {
  formatOcrErrorMessage,
  ImageDecodeError,
  ImageTooLargeError,
  InvalidImageTypeError,
  isOcrError,
  OcrHttpError,
  OcrNetworkError,
  OcrParseError,
  OcrTimeoutError,
  ShareError,
} from "@/effect/errors";
import type { OcrError } from "@/effect/errors";

describe("formatOcrErrorMessage", () => {
  it("formats every OcrError tag into a readable message", () => {
    const cases: ReadonlyArray<{
      readonly error: OcrError;
      readonly expectedSubstring: string;
    }> = [
      {
        error: new InvalidImageTypeError({
          message: "Unsupported",
          mimeType: "application/pdf",
        }),
        expectedSubstring: "application/pdf",
      },
      {
        error: new InvalidImageTypeError({
          message: "Unsupported",
          mimeType: "",
        }),
        expectedSubstring: "Select an image file",
      },
      {
        error: new ImageTooLargeError({
          maxBytes: 5 * 1024 * 1024,
          message: "Too large",
          sizeBytes: 12 * 1024 * 1024,
        }),
        expectedSubstring: "12 MB",
      },
      {
        error: new ImageDecodeError({
          message: "Corrupt image",
        }),
        expectedSubstring: "Unable to read this image",
      },
      {
        error: new OcrTimeoutError({
          message: "Timed out",
        }),
        expectedSubstring: "timed out",
      },
      {
        error: new OcrHttpError({
          message: "Payload too large",
          status: 413,
        }),
        expectedSubstring: "too large for the server",
      },
      {
        error: new OcrHttpError({
          message: "Bad Gateway",
          status: 502,
        }),
        expectedSubstring: "HTTP 502",
      },
      {
        error: new OcrHttpError({
          message: "Invalid receipt format",
          status: 422,
        }),
        expectedSubstring: "Invalid receipt format",
      },
      {
        error: new OcrNetworkError({
          message: "Failed to fetch",
        }),
        expectedSubstring: "Network error",
      },
      {
        error: new OcrParseError({
          message: "Decode failed",
        }),
        expectedSubstring: "Could not parse",
      },
    ];

    for (const testCase of cases) {
      expect(isOcrError(testCase.error)).toBe(true);
      expect(formatOcrErrorMessage(testCase.error)).toContain(
        testCase.expectedSubstring
      );
    }
  });

  it("distinguishes non-OCR errors with isOcrError", () => {
    expect(isOcrError(new ShareError({ message: "Share failed" }))).toBe(false);
    expect(isOcrError(new Error("generic"))).toBe(false);
    expect(isOcrError(null)).toBe(false);
    expect(isOcrError("error")).toBe(false);
  });
});
