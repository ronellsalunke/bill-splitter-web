import { ConfigProvider, Effect } from "effect";
import { describe, expect, it } from "vitest";

import { AppConfig } from "@/effect/config";

interface TestEnv {
  readonly VITE_API_BASE_URL?: string | undefined;
}

const readConfig = (env: TestEnv) =>
  Effect.runSync(
    AppConfig.pipe(
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromUnknown(env)
      )
    )
  );

describe("AppConfig (Effect Config)", () => {
  it("uses default values when environment variables are omitted", () => {
    expect(readConfig({})).toEqual({
      apiBaseUrl: "/api/v1",
      useMockApi: false,
    });
  });

  it.each([
    ["", "/api/v1"],
    ["   ", "/api/v1"],
    ["///", "/api/v1"],
    ["/api/v1/", "/api/v1"],
    ["  /custom/api///  ", "/custom/api"],
  ])("normalizes VITE_API_BASE_URL %j to %j", (input, expected) => {
    expect(readConfig({ VITE_API_BASE_URL: input }).apiBaseUrl).toBe(expected);
  });
});
