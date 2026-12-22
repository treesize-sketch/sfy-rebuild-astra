import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { canContactCoach } from "@/lib/access";
import { adminEmails, coachingEmails, isAdminEmail, isCoachingEmail, parseEmailList } from "@/lib/serverAllowlists";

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
    post = (await import("@/app/api/access-flags/route")).POST as unknown as RoutePost;
  });

  beforeEach(() => {
    state.authEnabled = true;
    state.verifyIdToken.mockReset();
    state.verifyIdToken.mockImplementation(async (token: string) => {
      if (token === "unverified") return { uid:"u6", email:"admin.one@example.com", email_verified:false };
      if (token === "admin-token") return { email_verified:true, uid: "u1", email: "Admin.One@Example.com" };
      if (token === "coached-token") return { email_verified:true, uid: "u2", email: "coached@example.com" };
      if (token === "both-token") return { email_verified:true, uid: "u3", email: "admin.two@example.com" };
      if (token === "member-token") return { email_verified:true, uid: "u4", email: "member@example.com" };
      if (token === "no-email-token") return { email_verified:true, uid: "u5" };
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

  it("denies a listed address without email verification", async () => {
    expect(await (await post(req({ idToken:"unverified" }))).json()).toEqual({admin:false,coaching:false});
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
    post = (await import("@/app/api/admin/route")).POST as unknown as RoutePost;
  });

  beforeEach(() => {
    state.authEnabled = true;
    state.verifyIdToken.mockReset();
    state.verifyIdToken.mockImplementation(async (token: string) => {
      if (token === "member-token") return { email_verified:true, uid: "u4", email: "member@example.com" };
      throw new Error("invalid");
    });
  });

  it("denies missing, forged and unverified identities for reads and writes", async()=>{
    process.env.ADMIN_EMAILS=ADMINS;
    for(const action of ["summary","resolveFeedback"]){
      expect((await post(req({action,email:"admin.one@example.com"}))).status).toBe(401);
      expect((await post(req({action,idToken:"invalid"}))).status).toBe(401);
      state.verifyIdToken.mockResolvedValueOnce({uid:"u",email_verified:false,email:"admin.one@example.com"});
      expect((await post(req({action,idToken:"unverified"}))).status).toBe(403);
    }
  });

  it("rejects nested paths and non-boolean feedback actions",async()=>{
    process.env.ADMIN_EMAILS=ADMINS;
    state.verifyIdToken.mockResolvedValue({uid:"a",email_verified:true,email:"admin.one@example.com"});
    for(const input of [{feedbackId:"a/b/c",resolved:true},{feedbackId:"a",resolved:"false"}]){
      expect((await post(req({idToken:"ok",action:"resolveFeedback",...input}))).status).toBe(400);
    }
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
