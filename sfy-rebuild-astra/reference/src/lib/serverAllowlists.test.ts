import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { canContactCoach } from "./access";
import { adminEmails, coachingEmails, isAdminEmail, isCoachingEmail, parseEmailList } from "./serverAllowlists";

// Server-only ADMIN_EMAILS and COACHING_EMAILS (same pattern as COMP_EMAILS in
// #173): the lists stay on the server, /api/access-flags answers { admin,
// coaching } for the verified token only, /api/admin and /api/contact use the
// server lists, and no file reads a NEXT_PUBLIC_ fallback.

const state = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  authEnabled: true,
  addDoc: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminAuth: () => (state.authEnabled ? { verifyIdToken: state.verifyIdToken } : null),
  getAdminDb: () => (state.authEnabled ? {} : null),
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => ({ name }),
  addDoc: (...args: unknown[]) => state.addDoc(...args),
}));
vi.mock("@/lib/rateLimit", () => ({ checkRateLimit: () => ({ ok: true }) }));

type JsonReq = { json: () => Promise<unknown> };
type RouteRes = { status: number; headers: Headers; json: () => Promise<Record<string, unknown>> };
type RoutePost = (req: JsonReq) => Promise<RouteRes>;

const ADMINS = " Admin.One@Example.com , admin.two@example.com,, ";
const COACHED = "Coached@Example.com,second.coached@example.com";
const KEYS = ["ADMIN_EMAILS", "COACHING_EMAILS", "NEXT_PUBLIC_ADMIN_EMAILS", "NEXT_PUBLIC_COACHING_EMAILS"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("server allowlist helpers", () => {
  it("parse like the comp list: split, trim, lowercase, drop blanks", () => {
    expect(parseEmailList(ADMINS)).toEqual(["admin.one@example.com", "admin.two@example.com"]);
    for (const raw of [undefined, null, "", " , ,"]) expect(parseEmailList(raw)).toEqual([]);
  });

  it("read the server-only ADMIN_EMAILS and COACHING_EMAILS per call", () => {
    process.env.ADMIN_EMAILS = ADMINS;
    process.env.COACHING_EMAILS = COACHED;
    expect(adminEmails()).toEqual(parseEmailList(ADMINS));
    expect(coachingEmails()).toEqual(parseEmailList(COACHED));
    expect(isAdminEmail("  ADMIN.ONE@example.com ")).toBe(true);
    expect(isCoachingEmail("coached@example.com")).toBe(true);
    expect(isAdminEmail("coached@example.com")).toBe(false);
    expect(isCoachingEmail("admin.one@example.com")).toBe(false);
    process.env.ADMIN_EMAILS = "new@example.com";
    expect(isAdminEmail("new@example.com")).toBe(true);
  });

  it("do not fall back to the NEXT_PUBLIC_ names", () => {
    delete process.env.ADMIN_EMAILS;
    delete process.env.COACHING_EMAILS;
    process.env.NEXT_PUBLIC_ADMIN_EMAILS = ADMINS;
    process.env.NEXT_PUBLIC_COACHING_EMAILS = COACHED;
    expect(adminEmails()).toEqual([]);
    expect(coachingEmails()).toEqual([]);
    expect(isAdminEmail("admin.one@example.com")).toBe(false);
    expect(isCoachingEmail("coached@example.com")).toBe(false);
  });

  it("are false for unlisted, empty, and look-alike emails", () => {
    const list = parseEmailList(ADMINS);
    for (const e of ["someone@example.com", "", null, undefined, "admin.one@example.com.evil"]) {
      expect(isAdminEmail(e, list)).toBe(false);
      expect(isCoachingEmail(e, list)).toBe(false);
    }
  });
});

describe("canContactCoach", () => {
  it("allows active subscribers or anyone the server put on the coaching list", () => {
    expect(canContactCoach({ subscriptionStatus: "active" })).toBe(true);
    expect(canContactCoach({ subscriptionStatus: "active", onCoachingList: false })).toBe(true);
    expect(canContactCoach({ onCoachingList: true })).toBe(true);
    expect(canContactCoach({ subscriptionStatus: "trialing", onCoachingList: true })).toBe(true);
  });

  it("refuses everyone else", () => {
    expect(canContactCoach({})).toBe(false);
    expect(canContactCoach({ subscriptionStatus: "trialing" })).toBe(false);
    expect(canContactCoach({ subscriptionStatus: "canceled", onCoachingList: false })).toBe(false);
  });
});

describe("/api/access-flags", () => {
  let post: RoutePost;
  const req = (body: unknown): JsonReq => ({ json: async () => body });

  beforeAll(async () => {
    post = (await import("../app/api/access-flags/route")).POST as unknown as RoutePost;
  });

  beforeEach(() => {
    state.authEnabled = true;
    state.verifyIdToken.mockReset();
    state.verifyIdToken.mockImplementation(async (token: string) => {
      if (token === "admin-token") return { uid: "u1", email: "Admin.One@Example.com" };
      if (token === "coached-token") return { uid: "u2", email: "coached@example.com" };
      if (token === "both-token") return { uid: "u3", email: "admin.two@example.com" };
      if (token === "member-token") return { uid: "u4", email: "member@example.com" };
      if (token === "no-email-token") return { uid: "u5" };
      throw new Error("invalid");
    });
    process.env.ADMIN_EMAILS = ADMINS;
    process.env.COACHING_EMAILS = `${COACHED},admin.two@example.com`;
  });

  it("answers the flags for the verified token email", async () => {
    const cases: [string, { admin: boolean; coaching: boolean }][] = [
      ["admin-token", { admin: true, coaching: false }],
      ["coached-token", { admin: false, coaching: true }],
      ["both-token", { admin: true, coaching: true }],
      ["member-token", { admin: false, coaching: false }],
      ["no-email-token", { admin: false, coaching: false }],
    ];
    for (const [token, flags] of cases) {
      const res = await post(req({ idToken: token }));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(flags);
      expect(state.verifyIdToken).toHaveBeenCalledWith(token);
    }
  });

  it("trusts only the verified token, not an email in the body", async () => {
    const res = await post(req({ idToken: "member-token", email: "admin.one@example.com" }));
    expect(await res.json()).toEqual({ admin: false, coaching: false });
  });

  it("never returns the lists and is not cacheable", async () => {
    const res = await post(req({ idToken: "both-token" }));
    const text = JSON.stringify(await res.json());
    for (const e of ["admin.one@example.com", "coached@example.com", "second.coached"]) expect(text).not.toContain(e);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("does not fall back to the NEXT_PUBLIC_ names", async () => {
    delete process.env.ADMIN_EMAILS;
    delete process.env.COACHING_EMAILS;
    process.env.NEXT_PUBLIC_ADMIN_EMAILS = ADMINS;
    process.env.NEXT_PUBLIC_COACHING_EMAILS = COACHED;
    expect(await (await post(req({ idToken: "admin-token" }))).json()).toEqual({ admin: false, coaching: false });
    expect(await (await post(req({ idToken: "coached-token" }))).json()).toEqual({ admin: false, coaching: false });
  });

  it("rejects missing or invalid tokens (401), a bad body (400), and answers 503 without Admin credentials", async () => {
    const missing = await post(req({}));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ error: "missing_token" });
    const invalid = await post(req({ idToken: "forged" }));
    expect(invalid.status).toBe(401);
    expect(await invalid.json()).toEqual({ error: "invalid_token" });
    const bad = await post({ json: async () => { throw new Error("bad json"); } });
    expect(bad.status).toBe(400);
    state.authEnabled = false;
    const off = await post(req({ idToken: "admin-token" }));
    expect(off.status).toBe(503);
    const body = await off.json();
    expect(body.admin).toBeUndefined();
    expect(body.coaching).toBeUndefined();
  });
});

describe("/api/admin uses the server ADMIN_EMAILS", () => {
  let post: RoutePost;
  const req = (body: unknown): JsonReq => ({ json: async () => body });

  beforeAll(async () => {
    post = (await import("../app/api/admin/route")).POST as unknown as RoutePost;
  });

  beforeEach(() => {
    state.authEnabled = true;
    state.verifyIdToken.mockReset();
    state.verifyIdToken.mockImplementation(async (token: string) => {
      if (token === "member-token") return { uid: "u4", email: "member@example.com" };
      throw new Error("invalid");
    });
  });

  it("is 503 when ADMIN_EMAILS is empty, even if the NEXT_PUBLIC_ name is set", async () => {
    delete process.env.ADMIN_EMAILS;
    process.env.NEXT_PUBLIC_ADMIN_EMAILS = "member@example.com";
    const res = await post(req({ idToken: "member-token" }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("admin_allowlist_empty");
  });

  it("is 403 for a verified email that is not on ADMIN_EMAILS", async () => {
    process.env.ADMIN_EMAILS = ADMINS;
    const res = await post(req({ idToken: "member-token" }));
    expect(res.status).toBe(403);
  });
});

describe("/api/contact uses the server COACHING_EMAILS", () => {
  let post: RoutePost;
  const req = (body: unknown): JsonReq => ({ json: async () => body });

  beforeAll(async () => {
    delete process.env.RESEND_API_KEY;
    post = (await import("../app/api/contact/route")).POST as unknown as RoutePost;
  });

  beforeEach(() => {
    state.addDoc.mockReset().mockResolvedValue({ id: "m1" });
  });

  const entitledFor = async (email: string, subscriptionStatus?: string) => {
    const res = await post(req({ name: "A", email, uid: "u", message: "Hello Derek", subscriptionStatus, page: "settings" }));
    expect(res.status).toBe(200);
    return (state.addDoc.mock.calls.at(-1)![1] as { entitled: boolean }).entitled;
  };

  it("marks a listed email entitled and an unlisted one not", async () => {
    process.env.COACHING_EMAILS = COACHED;
    expect(await entitledFor(" Coached@Example.com ")).toBe(true);
    expect(await entitledFor("member@example.com")).toBe(false);
    expect(await entitledFor("member@example.com", "active")).toBe(true);
  });

  it("ignores NEXT_PUBLIC_COACHING_EMAILS", async () => {
    delete process.env.COACHING_EMAILS;
    process.env.NEXT_PUBLIC_COACHING_EMAILS = COACHED;
    expect(await entitledFor("coached@example.com")).toBe(false);
  });
});

// ---- the lists never reach the browser ----
const ROOT = resolve(__dirname, "../..");
const SRC = join(ROOT, "src");
const HELPER = join(SRC, "lib", "serverAllowlists.ts");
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
    if (/^\s*import\s+type\s/.test(line)) continue;
    specs.add(m[1] ?? m[2]);
  }
  return [...specs].map((s) => resolveImport(file, s)).filter((p): p is string => !!p);
}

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

describe("admin and coaching lists stay server-side", () => {
  it("the admin and settings pages are client entry points (sanity)", () => {
    const graph = clientGraph();
    expect(graph.has(join(SRC, "app", "admin", "page.tsx"))).toBe(true);
    expect(graph.has(join(SRC, "app", "settings", "page.tsx"))).toBe(true);
    expect(graph.has(join(SRC, "lib", "access.ts"))).toBe(true);
  });

  it("no source file or Next config reads NEXT_PUBLIC_ADMIN_EMAILS or NEXT_PUBLIC_COACHING_EMAILS", () => {
    const extra = ["next.config.ts", "sentry.edge.config.ts", "sentry.server.config.ts"].map((f) => join(ROOT, f)).filter((f) => existsSync(f));
    const hits = [...FILES, ...extra].filter((f) => /NEXT_PUBLIC_(ADMIN|COACHING)_EMAILS/.test(read(f))).map(rel);
    expect(hits).toEqual([]);
  });

  it("only the server helper reads process.env.ADMIN_EMAILS or COACHING_EMAILS", () => {
    const re = /process\.env(?:\.(?:ADMIN|COACHING)_EMAILS|\[\s*["'](?:ADMIN|COACHING)_EMAILS["']\s*\])/;
    expect(FILES.filter((f) => re.test(read(f))).map(rel)).toEqual([rel(HELPER)]);
  });

  it("no client file mentions the list names or imports the helper", () => {
    const graph = clientGraph();
    expect(graph.has(HELPER)).toBe(false);
    const hits = [...graph].filter((f) => /ADMIN_EMAILS|COACHING_EMAILS|serverAllowlists["']/.test(read(f))).map(rel);
    expect(hits).toEqual([]);
  });

  it("only API routes import the server helper", () => {
    const importers = FILES.filter((f) => f !== HELPER && importsOf(f).includes(HELPER)).map(rel).sort();
    expect(importers).toEqual(["src/app/api/access-flags/route.ts", "src/app/api/admin/route.ts", "src/app/api/contact/route.ts"]);
  });

  it("the admin and settings pages take their flags from /api/access-flags", () => {
    const hook = read(join(SRC, "lib", "accessFlags.ts"));
    expect(hook).toContain('fetch("/api/access-flags"');
    for (const page of ["admin", "settings"]) {
      expect(read(join(SRC, "app", page, "page.tsx"))).toContain("useAccessFlags(user)");
    }
    const admin = read(join(SRC, "app", "admin", "page.tsx"));
    expect(admin).toContain("const isAdmin = flags.admin;");
    expect(admin).toContain("if (loading || !user || !flags.ready)");
    expect(read(join(SRC, "app", "settings", "page.tsx"))).toContain("onCoachingList: flags.coaching");
  });
});
