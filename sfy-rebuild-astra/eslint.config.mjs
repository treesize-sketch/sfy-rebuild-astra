import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default defineConfig([
  globalIgnores(["reference/**", "programs/**", "src/lib/blockData.ts", "src/data/engineBlock.ts", ".next/**", "next-env.d.ts", "coverage/**"]),
  ...next,
  ...typescript,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/demoAssets", "**/demoAssets.*"], message: "Use localDemo for playback." }],
      }],
    },
  },
  {
    files: ["src/**/*.{js,jsx,ts,tsx,mjs,mts}"],
    ignores: ["src/server/environment.ts", "src/instrumentation.ts"],
    rules: {
      "no-restricted-properties": ["error", {
        object: "process",
        property: "env",
        message: "Use validated configuration from src/server/environment.ts.",
      }],
    },
  },
]);
