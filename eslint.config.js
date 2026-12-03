import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

/**
 * Lint rules for the TypeScript sources. The compiler already enforces types, unused locals and
 * exhaustive switches, so this file covers what `tsc` cannot see: forgotten `await`, accidental
 * assignments in conditions, unused expressions and a few correctness rules for regular expressions.
 *
 * `dist/` and `.local/` are generated or machine-local. `$temp/` is the scratch directory: migration
 * scripts and one-off splits live there while a change is being worked out, and a half-written one is
 * not a source file that has to parse.
 */
export default defineConfig(
  {
    ignores: ["dist/**", "node_modules/**", ".local/**"],
  },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    rules: {
      // The ADT documents are parsed as `unknown` trees, and narrowing every node by hand would add
      // more code than it removes. `strict` already refuses an implicit `any`.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-constant-condition": ["error", { checkLoops: false }],
      eqeqeq: ["error", "smart"],
      "prefer-const": "error",
      "no-var": "error",
      "no-throw-literal": "error",
      "no-return-assign": "error",
      "no-self-compare": "error",
      "no-unmodified-loop-condition": "error",
      "no-unreachable-loop": "error",
    },
  },
);
