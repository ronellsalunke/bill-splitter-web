import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

if (
  globalThis.PointerEvent === undefined &&
  globalThis.MouseEvent !== undefined
) {
  // jsdom omits PointerEvent, which Base UI Checkbox uses when forwarding clicks.
  class PointerEventPolyfill extends globalThis.MouseEvent {
    readonly pointerType: string;

    constructor(type: string, init?: PointerEventInit) {
      super(type, init);
      this.pointerType = init?.pointerType ?? "";
    }
  }

  Object.defineProperty(globalThis, "PointerEvent", {
    configurable: true,
    value: PointerEventPolyfill,
    writable: true,
  });
}

afterEach(() => {
  cleanup();
});
