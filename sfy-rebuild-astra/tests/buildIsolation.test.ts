import { readFileSync } from "node:fs";
import { ESLint } from "eslint";
import { expect, it } from "vitest";
import config from "../vitest.config";
import tsconfig from "../tsconfig.json";
import next from "../next.config";

it("limits TypeScript and Vitest discovery to rebuild sources", () => {
  expect(tsconfig.exclude).toContain("reference");
  expect(tsconfig.include.every(path => /^(src\/|tests\/|\.next\/|[^/]+$)/.test(path))).toBe(true);
  expect(config.test?.include).toEqual(["{src,tests}/**/*.test.{ts,tsx}"]);
  expect(config.test?.exclude).toContain("reference/**");
  expect(config.server?.watch).toMatchObject({ ignored: ["**/reference/**"] });
});

it("ignores historical sources while linting the rebuild", async () => {
  const eslint = new ESLint();
  expect(await eslint.isPathIgnored("reference/src/app/page.tsx")).toBe(true);
  expect(await eslint.isPathIgnored("src/app/page.tsx")).toBe(false);
}, 15000);

it("restricts CSS discovery, tracing, formatting and deployment", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toContain("source(none)");
  expect(css).toContain('@source "../";');
  expect(next.outputFileTracingExcludes?.["/*"]).toContain("./reference/**/*");
  for (const file of [".prettierignore", ".vercelignore"]) {
    expect(readFileSync(file, "utf8").split(/\r?\n/)).toContain("reference/");
  }
});
