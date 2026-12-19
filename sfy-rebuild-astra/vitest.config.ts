import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["{src,tests}/**/*.test.{ts,tsx}"],
    exclude: [...configDefaults.exclude, "reference/**"],
    coverage: { include: ["src/**/*.{ts,tsx}"] },
  },
  server: { watch: { ignored: ["**/reference/**"] } },
});
