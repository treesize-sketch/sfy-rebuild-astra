import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The comp list must never reach the browser. No client file (a "use client"
// module or anything it imports) may read the comp env var or import the
// server-only helper, and NEXT_PUBLIC_COMP_EMAILS must not be read anywhere.

const ROOT = resolve(__dirname, "../..");
const SRC = join(ROOT, "src");
const HELPER = join(SRC, "lib", "compEmails.ts");
const EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs"];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (EXTS.some((e) => p.endsWith(e)) && !/\.test\.[jt]sx?$/.test(p)) out.push(p);
  }
  return out;
}

const FILES = walk(SRC);
const read = (p: string) => readFileSync(p, "utf8");
// Forward slashes on every OS, so the expected paths below hold on Windows too.
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const isClient = (src: string) => /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(src);

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null;
  const candidates = [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => join(base, "index" + e))];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

function importsOf(file: string): string[] {
  const src = read(file);
  const specs = new Set<string>();
  const re = /(?:import|export)\s+(?:type\s+)?(?:[^"';]*?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const line = src.slice(src.lastIndexOf("\n", m.index) + 1, m.index + m[0].length);
    if (/^\s*import\s+type\s/.test(line)) continue; // type-only imports are erased
    specs.add(m[1] ?? m[2]);
  }
  return [...specs].map((s) => resolveImport(file, s)).filter((p): p is string => !!p);
}

/** Every module reachable from the "use client" entry points. */
function clientGraph(): Set<string> {
  const seen = new Set<string>();
  const queue = FILES.filter((f) => isClient(read(f)));
  while (queue.length) {
    const f = queue.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    queue.push(...importsOf(f));
  }
  return seen;
}

describe("comp list stays server-side", () => {
  it("finds the client entry points (sanity)", () => {
    const graph = clientGraph();
    expect(graph.has(join(SRC, "lib", "auth-context.tsx"))).toBe(true);
    expect(graph.has(join(SRC, "app", "onboarding", "page.tsx"))).toBe(true);
  });

  it("no source file or Next config reads NEXT_PUBLIC_COMP_EMAILS except the funnel report", () => {
    // The report resolves this list to uids on the server and never returns it.
    // The client graph still must not see the name.
    const extra = ["next.config.ts", "sentry.edge.config.ts", "sentry.server.config.ts"]
      .map((f) => join(ROOT, f))
      .filter((f) => existsSync(f));
    const hits = [...FILES, ...extra].filter((f) => read(f).includes("NEXT_PUBLIC_COMP_EMAILS")).map(rel);
    expect(hits).toEqual(["src/app/api/internal/funnel-report/route.ts"]);
    expect(clientGraph().has(join(SRC, "app/api/internal/funnel-report/route.ts"))).toBe(false);
  });

  it("only the server helper reads process.env.COMP_EMAILS", () => {
    const hits = FILES.filter((f) => /process\.env(?:\.COMP_EMAILS|\[\s*["']COMP_EMAILS["']\s*\])/.test(read(f))).map(rel);
    expect(hits).toEqual([rel(HELPER)]);
  });

  it("no client file mentions COMP_EMAILS or imports the helper", () => {
    const graph = clientGraph();
    expect(graph.has(HELPER)).toBe(false);
    const hits = [...graph].filter((f) => /COMP_EMAILS|compEmails["']/.test(read(f))).map(rel);
    expect(hits).toEqual([]);
  });

  it("only API routes import the server helper", () => {
    const importers = FILES.filter((f) => f !== HELPER && importsOf(f).includes(HELPER)).map(rel).sort();
    expect(importers).toEqual([
      "src/app/api/admin/route.ts",
      "src/app/api/comp/route.ts",
      "src/app/api/internal/funnel-report/route.ts",
    ]);
  });

  it("auth-context waits for the server comp answer before the profile is ready", () => {
    const auth = read(join(SRC, "lib", "auth-context.tsx"));
    const listener = auth.slice(auth.indexOf("onAuthStateChanged(auth"), auth.indexOf("return () => {"));
    const both = listener.indexOf("Promise.all([getDoc(docRef), fetchCompStatus(next)])");
    expect(both).toBeGreaterThan(-1);
    expect(listener.indexOf("compVerifiedEmail = comp")).toBeGreaterThan(both);
    expect(listener.indexOf("setProfile(applyComp(next.email, loaded))")).toBeGreaterThan(both);
    expect(listener.indexOf("setProfileReady(true)")).toBeGreaterThan(both);
    expect(auth).toContain('fetch("/api/comp"');
  });
});
