import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

const baseRestrictedImportPatterns = [
  {
    message:
      "Vendored repos/ are read-only reference material. Import from installed packages instead.",
    regex: "(?:^|/)repos(?:/|$)",
  },
  {
    message:
      "Use @base-ui/react and shadcn (style: base-nova) instead of Radix UI.",
    regex: "^(?:@radix-ui/|radix-ui(?:/|$))",
  },
  {
    message: "Use @phosphor-icons/react instead of lucide-react.",
    regex: "^lucide-react(?:/|$)",
  },
  {
    message:
      "effect/testing/FastCheck was removed in Effect v4. Use effect/Arbitrary instead.",
    regex: "^(?:effect/testing(?:/|$)|fast-check(?:/|$))",
  },
];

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
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: baseRestrictedImportPatterns,
      },
    ],
    "react/forbid-component-props": [
      "error",
      {
        forbid: [
          {
            message:
              "Base UI components use the `render` prop instead of Radix `asChild`.",
            propName: "asChild",
          },
        ],
      },
    ],
  },
  overrides: [
    {
      files: ["src/domain/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              ...baseRestrictedImportPatterns,
              {
                message:
                  "Keep src/domain pure: do not import React, Zustand, TanStack, UI, routes, stores, or browser Effect services.",
                regex: String.raw`^(?:react(?:-dom)?(?:/|$)|zustand(?:/|$)|@tanstack/|@/(?:components|effect|routes|stores)(?:/|$)|(?:\.\./)+(?:src/)?(?:components|effect|routes|stores)(?:/|$))`,
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/effect/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              ...baseRestrictedImportPatterns,
              {
                message:
                  "Keep src/effect decoupled from UI and state layers: do not import React, Zustand, TanStack, components, routes, or stores.",
                regex: String.raw`^(?:react(?:-dom)?(?:/|$)|zustand(?:/|$)|@tanstack/|@/(?:components|routes|stores)(?:/|$)|(?:\.\./)+(?:src/)?(?:components|routes|stores)(?:/|$))`,
              },
            ],
          },
        ],
      },
    },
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
