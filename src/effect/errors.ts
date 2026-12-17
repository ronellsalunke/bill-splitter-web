import { Data } from "effect";

export class ShareError extends Data.TaggedError("ShareError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}
