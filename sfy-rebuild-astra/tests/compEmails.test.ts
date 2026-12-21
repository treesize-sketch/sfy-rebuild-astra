import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { compEmails, isCompEmail, parseCompEmails } from "@/lib/compEmails";

// Server-side comp list (COMP_EMAILS) and the /api/comp endpoint that answers
// { comp } for the verified Firebase ID token's email.

const state = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  authEnabled: true,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminAuth: () => (state.authEnabled ? { verifyIdToken: state.verifyIdToken } : null),
  getAdminDb: () => null,
}));

type JsonReq = { json: () => Promise<unknown> };
type RouteRes = { status: number; headers: Headers; json: () => Promise<Record<string, unknown>> };
type RoutePost = (req: JsonReq) => Promise<RouteRes>;

const LIST = " Comp.One@Example.com , comp.two@example.com,,QA-Alias+sfy@example.com ";
const savedComp = process.env.COMP_EMAILS;
const savedPublic = process.env.NEXT_PUBLIC_COMP_EMAILS;

function restoreEnv() {
  if (savedComp === undefined) delete process.env.COMP_EMAILS;
  else process.env.COMP_EMAILS = savedComp;
  if (savedPublic === undefined) delete process.env.NEXT_PUBLIC_COMP_EMAILS;
  else process.env.NEXT_PUBLIC_COMP_EMAILS = savedPublic;
}

afterEach(restoreEnv);

describe("parseCompEmails", () => {
  it("splits on commas, trims, lowercases, and drops blanks", () => {
    expect(parseCompEmails(LIST)).toEqual([
      "comp.one@example.com",
      "comp.two@example.com",
      "qa-alias+sfy@example.com",
    ]);
  });

  it("returns an empty list for unset, empty, or comma-only values", () => {
    expect(parseCompEmails(undefined)).toEqual([]);
    expect(parseCompEmails(null)).toEqual([]);
    expect(parseCompEmails("")).toEqual([]);
    expect(parseCompEmails(" , ,")).toEqual([]);
  });
});

describe("compEmails and isCompEmail", () => {
  it("reads the server-only COMP_EMAILS", () => {
    process.env.COMP_EMAILS = LIST;
    expect(compEmails()).toEqual(parseCompEmails(LIST));
    expect(isCompEmail("comp.one@example.com")).toBe(true);
    expect(isCompEmail("  COMP.TWO@EXAMPLE.COM ")).toBe(true);
    expect(isCompEmail("qa-alias+sfy@example.com")).toBe(true);
  });

  it("does not fall back to NEXT_PUBLIC_COMP_EMAILS", () => {
    delete process.env.COMP_EMAILS;
    process.env.NEXT_PUBLIC_COMP_EMAILS = LIST;
    expect(compEmails()).toEqual([]);
    expect(isCompEmail("comp.one@example.com")).toBe(false);
  });

  it("is false for unlisted, empty, and missing emails", () => {
    const list = parseCompEmails(LIST);
    expect(isCompEmail("someone@example.com", list)).toBe(false);
    expect(isCompEmail("", list)).toBe(false);
    expect(isCompEmail(null, list)).toBe(false);
    expect(isCompEmail(undefined, list)).toBe(false);
    expect(isCompEmail("comp.one@example.com.evil", list)).toBe(false);
  });
});

describe("/api/comp", () => {
  let post: RoutePost;

  beforeAll(async () => {
    post = (await import("@/app/api/comp/route")).POST as unknown as RoutePost;
  });

  beforeEach(() => {
    state.authEnabled = true;
    state.verifyIdToken.mockReset();
    state.verifyIdToken.mockImplementation(async (token: string) => {
      if (token === "unverified") return { uid:"u6", email:"comp.one@example.com", email_verified:false };
      if (token === "comp-token") return { email_verified:true, uid: "u-comp", email: "Comp.One@Example.com" };
      if (token === "qa-token") return { email_verified:true, uid: "u-qa", email: "qa-alias+sfy@example.com" };
      if (token === "member-token") return { email_verified:true, uid: "u-member", email: "member@example.com" };
      if (token === "no-email-token") return { email_verified:true, uid: "u-phone" };
      throw new Error("invalid");
    });
    process.env.COMP_EMAILS = LIST;
  });

  const req = (body: unknown): JsonReq => ({ json: async () => body });

  it("returns comp true when the verified token email is on COMP_EMAILS", async () => {
    for (const token of ["comp-token", "qa-token"]) {
      const res = await post(req({ idToken: token }));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ comp: true });
      expect(state.verifyIdToken).toHaveBeenCalledWith(token);
    }
  });

  it("returns comp false for a verified email that is not on the list", async () => {
    const res = await post(req({ idToken: "member-token" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ comp: false });
  });

  it("returns comp false for a verified token with no email", async () => {
    const res = await post(req({ idToken: "no-email-token" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ comp: false });
  });

  it("denies a listed address without email verification", async () => {
    expect(await (await post(req({ idToken:"unverified" }))).json()).toEqual({comp:false});
  });

  it("trusts only the verified token, not an email in the body", async () => {
    const res = await post(req({ idToken: "member-token", email: "comp.one@example.com" }));
    expect(await res.json()).toEqual({ comp: false });
  });

  it("never returns the list itself and is not cacheable", async () => {
    const res = await post(req({ idToken: "comp-token" }));
    const text = JSON.stringify(await res.json());
    expect(text).not.toContain("comp.two@example.com");
    expect(text).not.toContain("qa-alias");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("does not fall back to NEXT_PUBLIC_COMP_EMAILS", async () => {
    delete process.env.COMP_EMAILS;
    process.env.NEXT_PUBLIC_COMP_EMAILS = LIST;
    const res = await post(req({ idToken: "comp-token" }));
    expect(await res.json()).toEqual({ comp: false });
  });

  it("rejects a missing or invalid token with 401", async () => {
    const missing = await post(req({}));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ error: "missing_token" });
    const invalid = await post(req({ idToken: "forged" }));
    expect(invalid.status).toBe(401);
    expect(await invalid.json()).toEqual({ error: "invalid_token" });
  });

  it("rejects a bad body with 400", async () => {
    const res = await post({ json: async () => { throw new Error("bad json"); } });
    expect(res.status).toBe(400);
  });

  it("returns 503 without Admin credentials (client reads not comped)", async () => {
    state.authEnabled = false;
    const res = await post(req({ idToken: "comp-token" }));
    expect(res.status).toBe(503);
    expect((await res.json()).comp).toBeUndefined();
  });
});
