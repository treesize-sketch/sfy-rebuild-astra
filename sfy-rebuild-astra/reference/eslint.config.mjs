import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // React Compiler is not enabled (next.config.ts has no reactCompiler), so
      // this rule only reports whether the compiler *could* optimize a component.
      // On src/app/workout/page.tsx it contradicts exhaustive-deps: adding the
      // deps that rule asks for raises more of these. Turn it back on together
      // with reactCompiler. The other react-hooks rules stay on. (2026-10-10)
      "react-hooks/preserve-manual-memoization": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Agent worktrees and local tooling (each worktree carries its own .next build).
    ".claude/**",
  ]),
]);

export default eslintConfig;
