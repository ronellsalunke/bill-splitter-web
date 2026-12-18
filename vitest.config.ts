import { existsSync } from "node:fs";
import path from "node:path";

import { configDefaults, defineConfig } from "vitest/config";

for (const lockfile of ["package-lock.json", "pnpm-lock.yaml", "yarn.lock"]) {
  if (existsSync(path.resolve(import.meta.dirname, lockfile))) {
    throw new Error(
      `Forbidden lockfile ${lockfile} detected. Use Bun (bun.lock) exclusively.`
    );
  }
}

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    exclude: [...configDefaults.exclude, "repos/**", "node_modules/**"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
