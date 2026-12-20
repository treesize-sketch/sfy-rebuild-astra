import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { assertOutsideArchive, auditBuild, checkCss } from "../tools-node/isolation.mjs";
import { ESLint } from "eslint";
import { expect, it } from "vitest";
import config from "../vitest.config";
import tsconfig from "../tsconfig.json";
import next from "../next.config";

it("applies LF normalization to root CI files and nested app files", () => {
  for (const file of ["../.github/workflows/ci.yml", "src/app/page.tsx"]) {
    const attributes = execFileSync("git", ["check-attr", "text", "eol", "--", file], { encoding: "utf8" });
    expect(attributes).toContain("text: auto");
    expect(attributes).toContain("eol: lf");
  }
});

it("walks the real TypeScript graph and rejects archive paths after resolution", () => {
  execFileSync(process.execPath, ["tools-node/check-graph.mjs"]);
  expect(() => assertOutsideArchive("src/../reference/src/app/page.tsx")).toThrow(/Reference dependency/);
  expect(() => assertOutsideArchive("src/referenceHelpers.ts")).not.toThrow();
}, 30000);

it("rejects the archived homepage spacer in compiled CSS", () => {
  expect(() => checkCss(".h-4{height:1rem}")).not.toThrow();
  expect(() => checkCss(".h-\\[184px\\]{height:184px}")).toThrow(/Reference-only/);
});

it("fails on a transitive import even when the archive is excluded from discovery", () => {
  const root = mkdtempSync(join(tmpdir(), "sfy-graph-"));
  try {
    mkdirSync(join(root, "reference"));
    writeFileSync(join(root, "tsconfig.json"), JSON.stringify({
      files: ["entry.ts"], exclude: ["reference"], compilerOptions: { noLib: true },
    }));
    writeFileSync(join(root, "entry.ts"), 'import "./helper";');
    writeFileSync(join(root, "helper.ts"), 'import "./reference/old";');
    writeFileSync(join(root, "reference/old.ts"), "export {};");
    expect(() => execFileSync(process.execPath, [resolve("tools-node/check-graph.mjs")],
      { cwd: root, stdio: "pipe" })).toThrow(/Reference dependency: .*old\.ts/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 15000);

it("rejects an archived dependency in a server trace", () => {
  const root = mkdtempSync(join(tmpdir(), "sfy-trace-"));
  try {
    mkdirSync(join(root, "server"));
    mkdirSync(join(root, "static"));
    writeFileSync(join(root, "static/app.css"), ".h-4{height:1rem}");
    writeFileSync(join(root, "server/page.js.nft.json"), JSON.stringify({
      files: [resolve("reference/src/app/page.tsx")],
    }));
    expect(() => auditBuild(root)).toThrow(/Reference dependency/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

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
  const [adapter] = await eslint.lintText("export const key = process.env.STRIPE_SECRET_KEY;", {
    filePath: "src/server/test-adapter.ts",
  });
  expect(adapter.messages.map(message => message.ruleId)).toContain("no-restricted-properties");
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

it("prevents accidental use of the historical bucket in the runtime", async () => {
  const eslint = new ESLint();
  for (const path of ["@/lib/demoAssets", "../lib/demoAssets", "./demoAssets"]) {
    const [result] = await eslint.lintText('export { demoAssetUrl } from "' + path + '";',
      { filePath: "src/components/Example.tsx" });
    expect(result.messages.map(m => m.ruleId)).toContain("no-restricted-imports");
  }
}, 15000);
