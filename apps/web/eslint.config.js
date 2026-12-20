import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

/** Blank lines that separate a function into steps. See docs/CODE_STYLE.md. */
const paddingLines = [
  { blankLine: "always", prev: "*", next: ["return", "throw", "function", "class"] },
  { blankLine: "always", prev: "*", next: ["block-like", "try"] },
  { blankLine: "always", prev: ["block-like", "try", "function", "class"], next: "*" },
  { blankLine: "always", prev: "import", next: "*" },
  { blankLine: "any", prev: "import", next: "import" },

  // A guard or loop may sit right under the line that prepares it.
  { blankLine: "any", prev: ["const", "let"], next: ["if", "for", "while"] },
];

export default defineConfig(
  { ignores: ["dist"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    plugins: { "@stylistic": stylistic },
    rules: {
      "@stylistic/padding-line-between-statements": ["error", ...paddingLines],
      "@stylistic/lines-between-class-members": ["error", "always", { exceptAfterSingleLine: true }],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      complexity: ["error", 10],
      curly: ["error", "all"],
      eqeqeq: "error",
      "max-depth": ["error", 3],
      "max-lines": ["error", { max: 250, skipBlankLines: true, skipComments: true }],
      "max-params": ["error", 4],
      "no-else-return": "error",
      "no-nested-ternary": "error",
      "prefer-const": "error",
    },
  },
);
