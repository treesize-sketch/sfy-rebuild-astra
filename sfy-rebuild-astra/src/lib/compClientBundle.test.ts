import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The comp list must never reach the browser. No client file (a "use client"
// module or anything it imports) may read the comp env var or import the
// server-only helper, and NEXT_PUBLIC_COMP_EMAILS must not be read anywhere.

const ROOT = resolve(__dirname, "../..");
const SRC = join(ROOT, "src");
const helpers=["compEmails","serverAllowlists"].map(name=>join(SRC,"lib",name+".ts"));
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


describe("server lists and browser entry points",()=>{
  it("keeps current client entries and their dependencies clear of staff names",()=>{
    const graph=clientGraph();
    for(const p of ["app/onboarding/page.tsx","app/admin/page.tsx","lib/auth-context.tsx","lib/access.ts","app/settings/page.tsx","app/dashboard/page.tsx","components/AccessGate.tsx"])
      expect(graph.has(join(SRC,p)),p).toBe(true);
    for(const p of helpers)expect(graph.has(p)).toBe(false);
    expect(graph.has(join(SRC,"server/environment.ts"))).toBe(false);
    expect([...graph].filter(f=>/COMP_EMAILS|ADMIN_EMAILS|COACHING_EMAILS|compEmails["']|serverAllowlists["']/.test(read(f))).map(rel)).toEqual([]);
    const extra=["next.config.ts","sentry.edge.config.ts","sentry.server.config.ts"].map(f=>join(ROOT,f)).filter(f=>existsSync(f));
    expect([...FILES,...extra].filter(f=>/NEXT_PUBLIC_(COMP|ADMIN|COACHING)_EMAILS/.test(read(f))).map(rel)).toEqual([]);
    expect(FILES.filter(f=>/staffSetting\(/.test(read(f))).map(rel).sort()).toEqual([...helpers.map(rel),"src/server/environment.ts"].sort());
    expect(FILES.filter(f=>/process\.env(?:\.|\[).*?(ADMIN|COMP|COACHING)_EMAILS/.test(read(f))).map(rel)).toEqual([]);
    for(const [i,helper] of helpers.entries()){
      const paths=FILES.filter(f=>importsOf(f).includes(helper)).map(rel).sort();
      const expected=(i===0?["comp","admin","internal/funnel-report"]:["access-flags","admin","contact"])
        .map(name=>"src/app/api/"+name+"/route.ts").filter(p=>existsSync(join(ROOT,p))).sort();
      expect(paths).toEqual(expected);
      expect(paths).toContain(i===0?"src/app/api/comp/route.ts":"src/app/api/access-flags/route.ts");
    }
  });
  it("waits for comp alongside the profile before access and uses server flags for contact",()=>{
    const auth=read(join(SRC,"lib/auth-context.tsx"));
    const listener=auth.slice(auth.indexOf("onAuthStateChanged(auth"),auth.indexOf("return () => {"));
    const both=listener.indexOf("Promise.all([loadProfile(db,next.uid),fetchCompStatus(next)])");
    expect(both).toBeGreaterThan(-1);
    expect(listener.indexOf("setComp(verified)")).toBeGreaterThan(both);
    expect(listener.indexOf("setProfile(verified ?")).toBeGreaterThan(both);
    expect(listener.indexOf("setLoading(false)")).toBeGreaterThan(both);
    expect(auth).toContain('fetch("/api/comp"');
    expect(read(join(SRC,"lib/accessFlags.ts"))).toContain('fetch("/api/access-flags"');
    const admin=read(join(SRC,"app/admin/page.tsx"));
    expect(admin).toContain("useAccessFlags(user)");
    expect(admin).toContain("const isAdmin = flags.admin;");
    expect(admin).toContain("if (loading || !user || !flags.ready)");
    const settings=read(join(SRC,"app/settings/page.tsx"));
    expect(settings).toContain("useAccessFlags(user)");
    expect(settings).toContain("onCoachingList: flags.coaching");
  });
});
