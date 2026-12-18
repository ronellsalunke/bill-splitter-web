import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

export default defineConfig({
  extends: [core, react, cloudflare],
  env: {
    ...core.env,
    ...cloudflare.env,
  },
  options: {
    typeAware: true,
    typeCheck: false,
  },
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    ...(cloudflare.ignorePatterns ?? []),
    "src/routeTree.gen.ts",
    "repos/**",
    "dist/**",
  ],
  overrides: [
    {
      files: ["**/*.tsx"],
      rules: {
        "typescript/no-misused-promises": [
          "error",
          { checksVoidReturn: { attributes: false } },
        ],
        "unicorn/filename-case": [
          "error",
          { cases: { kebabCase: true, pascalCase: true } },
        ],
      },
    },
    {
      files: ["src/components/ui/**/*.tsx"],
      rules: {
        "func-style": "off",
        "import/consistent-type-specifier-style": "off",
        "import/no-namespace": "off",
        "jsx-a11y/label-has-associated-control": "off",
        "jsx-a11y/prefer-tag-over-role": "off",
        "no-use-before-define": "off",
      },
    },
  ],
});
