import { Config, ConfigProvider } from "effect";

const DEFAULT_API_BASE_URL = "/api/v1";

const normalizeApiBaseUrl = (raw: string): string => {
  const normalized = raw.trim().replace(/\/+$/u, "");
  return normalized.length === 0 ? DEFAULT_API_BASE_URL : normalized;
};

export const ApiBaseUrlConfig = Config.String("VITE_API_BASE_URL").pipe(
  Config.withDefault(DEFAULT_API_BASE_URL),
  Config.map(normalizeApiBaseUrl)
);

export const UseMockApiConfig = Config.Boolean("VITE_USE_MOCK_API").pipe(
  Config.withDefault(false)
);

export const AppConfig = Config.all({
  apiBaseUrl: ApiBaseUrlConfig,
  useMockApi: UseMockApiConfig,
});

export type AppConfigValue = Config.Success<typeof AppConfig>;

export const EnvConfigProviderLayer = ConfigProvider.layer(
  ConfigProvider.fromUnknown(import.meta.env)
);
