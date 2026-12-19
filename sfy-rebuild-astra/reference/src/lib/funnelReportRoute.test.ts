import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const state = vi.hoisted(() => ({
  db: true,
  auth: true,
  docs: [] as Array<Record<string, unknown>>,
  writes: [] as string[],
  queries: [] as string[],
  emails: new Map<string, string>(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminDb: () => {
    if (!state.db) return null;
    return {
      collection(name: string) {
        if (name !== "funnel_events") throw new Error(`unexpected collection ${name}`);
        const filters: Array<{ op: string; value: unknown }> = [];
        const api = {
          where(field: string, op: string, value: unknown) {
            filters.push({ op, value });
            state.queries.push(`${field}${op}${String(value)}`);
            return api;
          },
          orderBy() {
            state.writes.push("orderBy");
            return api;
          },
          add() {
            state.writes.push("add");
          },
          set() {
            state.writes.push("set");
          },
          update() {
            state.writes.push("update");
          },
          delete() {
            state.writes.push("delete");
          },
          doc() {
            return {
              set() {
                state.writes.push("set");
              },
              update() {
                state.writes.push("update");
              },
              create() {
                state.writes.push("create");
              },
              delete() {
                state.writes.push("delete");
              },
            };
          },
          async get() {
            const start = String(filters.find((filter) => filter.op === ">=")?.value ?? "");
            const end = String(filters.find((filter) => filter.op === "<")?.value ?? "");
            const docs = state.docs.filter((doc) => {
              const ts = typeof doc.ts === "string" ? doc.ts : "";
              return ts >= start && ts < end;
            });
            return { docs: docs.map((data) => ({ data: () => data })), size: docs.length };
          },
        };
        return api;
      },
    };
  },
  getAdminAuth: () =>
    state.auth
      ? {
          async getUserByEmail(email: string) {
            const uid = state.emails.get(email.trim().toLowerCase());
            if (!uid) throw new Error("no user");
            return { uid };
          },
        }
      : null,
}));

type RouteGet = (req: NextRequest) => Promise<{
  status: number;
  headers: Headers;
  json: () => Promise<Record<string, unknown>>;
}>;

const SECRET = "funnel-report-test-secret";
const ANON = "anonRealPerson01";
const UID = "uidRealPerson0001";
const COMP_UID = "uidCompPerson0001";
const PUBLIC_UID = "uidPublicComp0001";
const MANUAL_UID = "uidManualExclude01";
const QA_ANON = "anonQaPerson00001";
const OUTSIDE = "anonOutsideWindow1";
const COMP_EMAIL = "comp.person@example.com";
const PUBLIC_EMAIL = "public.comp@example.com";
const ROUTE_SRC = readFileSync(new URL("../app/api/internal/funnel-report/route.ts", import.meta.url), "utf8");

const saved: Record<string, string | undefined> = {};

function remember(name: string) {
  saved[name] = process.env[name];
}

function restore(name: string) {
  if (saved[name] === undefined) delete process.env[name];
  else process.env[name] = saved[name];
}

function call(query: string, authorization?: string) {
  const headers = new Headers();
  if (authorization !== undefined) headers.set("authorization", authorization);
  return get({
    url: `http://localhost/api/internal/funnel-report${query}`,
    headers,
  } as unknown as NextRequest);
}

let get: RouteGet;

beforeAll(async () => {
  get = (await import("../app/api/internal/funnel-report/route")).GET as unknown as RouteGet;
  for (const name of ["FUNNEL_REPORT_SECRET", "COMP_EMAILS", "NEXT_PUBLIC_COMP_EMAILS", "FUNNEL_REPORT_EXCLUDE_UIDS"]) {
    remember(name);
  }
});

beforeEach(() => {
  state.db = true;
  state.auth = true;
  state.docs = [];
  state.writes = [];
  state.queries = [];
  state.emails = new Map([
    [COMP_EMAIL, COMP_UID],
    [PUBLIC_EMAIL, PUBLIC_UID],
  ]);
  process.env.FUNNEL_REPORT_SECRET = SECRET;
  process.env.COMP_EMAILS = ` ${COMP_EMAIL} , nobody@example.com `;
  process.env.NEXT_PUBLIC_COMP_EMAILS = PUBLIC_EMAIL;
  process.env.FUNNEL_REPORT_EXCLUDE_UIDS = MANUAL_UID;
});

afterEach(() => {
  for (const name of ["FUNNEL_REPORT_SECRET", "COMP_EMAILS", "NEXT_PUBLIC_COMP_EMAILS", "FUNNEL_REPORT_EXCLUDE_UIDS"]) {
    restore(name);
  }
});

describe("GET /api/internal/funnel-report", () => {
  it("is GET only and the handler never writes", () => {
    expect(ROUTE_SRC).toContain("export async function GET");
    expect(ROUTE_SRC).not.toMatch(/export async function (POST|PUT|PATCH|DELETE)/);
    expect(ROUTE_SRC).not.toMatch(/\.(set|add|update|delete|create)\(/);
  });

  it("returns 503 when the secret is unset, even if a bearer is sent", async () => {
    delete process.env.FUNNEL_REPORT_SECRET;
    const res = await call("?from=2026-10-01&to=2026-10-01", `Bearer ${SECRET}`);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "not_configured" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(state.queries).toEqual([]);
  });

  it("returns 401 when the bearer is missing or wrong", async () => {
    const missing = await call("?from=2026-10-01&to=2026-10-01");
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ error: "unauthorized" });
    const wrong = await call("?from=2026-10-01&to=2026-10-01", "Bearer nope");
    expect(wrong.status).toBe(401);
    expect(JSON.stringify(await wrong.json())).not.toContain(SECRET);
    expect(state.queries).toEqual([]);
  });

  it("returns 400 for a bad window and does not read Firestore", async () => {
    const res = await call("?from=2026-10-08&to=2026-10-01", `Bearer ${SECRET}`);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_window" });
    expect(state.queries).toEqual([]);
  });

  it("returns 503 when Admin Firestore is unavailable", async () => {
    state.db = false;
    const res = await call("?from=2026-10-01&to=2026-10-01", `Bearer ${SECRET}`);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "admin_not_configured" });
  });

  it("returns 503 when comp emails cannot be resolved", async () => {
    state.auth = false;
    const res = await call("?from=2026-10-01&to=2026-10-01", `Bearer ${SECRET}`);
    expect(res.status).toBe(503);
    expect(state.queries).toEqual([]);
  });

  it("counts the window, drops test and qa people, and returns no identities", async () => {
    state.docs = [
      {
        event: "landing_view",
        path: "/onboarding",
        ts: "2026-10-01T14:00:00.000Z",
        anonId: ANON,
        source: "ig",
        utm_campaign: "spring",
        email: COMP_EMAIL,
        name: "Pat Example",
        ip: "203.0.113.9",
      },
      {
        event: "identity_stitch",
        ts: "2026-10-01T15:00:00.000Z",
        anonId: ANON,
        uid: UID,
      },
      {
        event: "checkout_started",
        ts: "2026-10-01T16:00:00.000Z",
        uid: UID,
        source: "ig",
      },
      {
        event: "onboarding_q1",
        ts: "2026-10-01T14:10:00.000Z",
        uid: COMP_UID,
        source: "direct",
        email: COMP_EMAIL,
      },
      {
        event: "account_created",
        ts: "2026-10-01T14:20:00.000Z",
        uid: PUBLIC_UID,
        source: "email",
      },
      {
        event: "reveal_viewed",
        ts: "2026-10-01T14:30:00.000Z",
        uid: MANUAL_UID,
        source: "fb",
      },
      {
        event: "onboarding_q6",
        ts: "2026-10-01T14:40:00.000Z",
        anonId: QA_ANON,
        source: "direct",
        utm_campaign: "qa_signup_audit",
      },
      {
        event: "onboarding_q1",
        ts: "2026-09-01T14:00:00.000Z",
        anonId: OUTSIDE,
        source: "ig",
      },
    ];

    const res = await call("?from=2026-10-01&to=2026-10-01", `Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({
      from: "2026-10-01",
      to: "2026-10-01",
      timezone: "America/New_York",
      start: "2026-10-01T04:00:00.000Z",
      end: "2026-10-02T04:00:00.000Z",
      steps: {
        onboarding_view: 1,
        q1: 0,
        q6: 0,
        reveal_viewed: 0,
        account_created: 0,
        checkout_start: 1,
        start_trial: 0,
        purchase: 0,
      },
      excluded: { qaCampaign: 1, testAccounts: 3 },
    });
    expect(state.queries).toEqual([
      "ts>=2026-10-01T04:00:00.000Z",
      "ts<2026-10-02T04:00:00.000Z",
    ]);
    expect(state.writes).toEqual([]);
    const text = JSON.stringify(body);
    for (const secret of [ANON, UID, COMP_UID, PUBLIC_UID, MANUAL_UID, QA_ANON, OUTSIDE, COMP_EMAIL, PUBLIC_EMAIL, "Pat Example", "203.0.113.9", SECRET, "nobody@example.com"]) {
      expect(text).not.toContain(secret);
    }
  });
});
