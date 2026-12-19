import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

// Vitest config for the SFY Coach app. Node environment (all current tests
// target lib/ code — pure functions with no DOM). Mirrors the tsconfig
// "@/*" alias so tests import lib modules the same way app code does.
export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // The huge auto-generated data modules are noise in coverage output.
    coverage: {
      exclude: ["src/lib/blockData.ts", "src/lib/knowledge-data.ts", "src/data/**", ".next/**"],
    },
  },
});
