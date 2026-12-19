import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default defineConfig([
  globalIgnores(["reference/**", ".next/**", "next-env.d.ts", "coverage/**"]),
  ...next,
  ...typescript,
]);
