import { ConfigProvider, Effect } from "effect";
import { describe, expect, it } from "vitest";

import { AppConfig } from "@/effect/config";

interface TestEnv {
  readonly VITE_API_BASE_URL?: string | undefined;
  readonly VITE_USE_MOCK_API?: string | boolean | undefined;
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

  it("normalizes empty and whitespace VITE_API_BASE_URL to /api/v1", () => {
    expect(readConfig({ VITE_API_BASE_URL: "" }).apiBaseUrl).toBe("/api/v1");
    expect(readConfig({ VITE_API_BASE_URL: "   " }).apiBaseUrl).toBe("/api/v1");
    expect(readConfig({ VITE_API_BASE_URL: "///" }).apiBaseUrl).toBe("/api/v1");
  });

  it("strips trailing slashes and surrounding whitespace from VITE_API_BASE_URL", () => {
    expect(readConfig({ VITE_API_BASE_URL: "/api/v1/" }).apiBaseUrl).toBe(
      "/api/v1"
    );
    expect(
      readConfig({ VITE_API_BASE_URL: "  /custom/api///  " }).apiBaseUrl
    ).toBe("/custom/api");
  });

  it("parses VITE_USE_MOCK_API booleans accurately without truthy string bugs", () => {
    expect(readConfig({ VITE_USE_MOCK_API: undefined }).useMockApi).toBe(false);
    expect(readConfig({ VITE_USE_MOCK_API: "" }).useMockApi).toBe(false);
    expect(readConfig({ VITE_USE_MOCK_API: "false" }).useMockApi).toBe(false);
    expect(readConfig({ VITE_USE_MOCK_API: false }).useMockApi).toBe(false);
    expect(readConfig({ VITE_USE_MOCK_API: "true" }).useMockApi).toBe(true);
    expect(readConfig({ VITE_USE_MOCK_API: true }).useMockApi).toBe(true);
  });
});
