// first_session_complete wiring: the route stores it once per uid, and the
// workout page fires it (funnel POST and Meta pixel) only on the save that
// finishes a member's first session.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  adminEnabled: true,
  created: new Map<string, unknown>(),
  create: vi.fn(),
  add: vi.fn(),
  docIds: [] as string[],
  clientSet: vi.fn(),
  clientAdd: vi.fn(),
}));

vi.mock("@/server/funnelDb", () => ({
  funnelClient: () => ({}),
  getAdminDb: () =>
    state.adminEnabled
      ? {
          collection: (name: string) => ({
            add: (data: unknown) => state.add(name, data),
            doc: (id: string) => {
              state.docIds.push(id);
              return { create: (data: unknown) => state.create(name, id, data) };
            },
          }),
        }
      : null,
}));



vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => ({ name }),
  doc: (_db: unknown, name: string, id: string) => ({ name, id }),
  addDoc: (ref: unknown, data: unknown) => state.clientAdd(ref, data),
  setDoc: (ref: unknown, data: unknown) => state.clientSet(ref, data),
}));

type RoutePost = (req: unknown) => Promise<{ json: () => Promise<Record<string, unknown>> }>;
let post: RoutePost;

const UID = "uidAbc123XYZ0000000000000001";

function req(body: unknown) {
  return { json: async () => body, headers: new Headers() };
}

beforeAll(async () => {
  post = (await import("../app/api/funnel-event/route")).POST as unknown as RoutePost;
});

beforeEach(() => {
  state.adminEnabled = true;
  state.created.clear();
  state.docIds.length = 0;
  state.create.mockReset();
  state.create.mockImplementation(async (_name: string, id: string, data: unknown) => {
    if (state.created.has(id)) {
      throw Object.assign(new Error("6 ALREADY_EXISTS: Document already exists"), { code: 6 });
    }
    state.created.set(id, data);
  });
  state.add.mockReset();
  state.add.mockResolvedValue(undefined);
  state.clientSet.mockReset();
  state.clientSet.mockResolvedValue(undefined);
  state.clientAdd.mockReset();
  state.clientAdd.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("funnel-event route: first_session_complete once per uid", () => {
  const body = { event: "first_session_complete", source: "direct", ts: "2026-10-02T22:00:00.000Z", uid: UID };

  it("creates first_session_complete_<uid>, and a repeat is a no-op that still answers ok", async () => {
    const first = await (await post(req(body))).json();
    expect(first).toEqual({ ok: true, stored: true });
    expect(state.docIds).toEqual([`first_session_complete_${UID}`]);
    expect(state.created.get(`first_session_complete_${UID}`)).toMatchObject({
      event: "first_session_complete",
      uid: UID,
    });

    const again = await (await post(req(body))).json();
    expect(again).toEqual({ ok: true, stored: true, duplicate: true });
    expect(state.create).toHaveBeenCalledTimes(2);
    expect(state.created.size).toBe(1);
    expect(state.add).not.toHaveBeenCalled();
    expect(state.clientAdd).not.toHaveBeenCalled();
    expect(state.clientSet).not.toHaveBeenCalled();
  });

  it("drops the event without a uid instead of storing an undeduped copy", async () => {
    const res = await (await post(req({ ...body, uid: undefined }))).json();
    expect(res).toEqual({ ok: true, stored: false, error: "missing_uid" });
    expect(state.create).not.toHaveBeenCalled();
    expect(state.add).not.toHaveBeenCalled();
    expect(state.clientAdd).not.toHaveBeenCalled();
  });

  it("falls back to the client SDK under the same fixed id when Admin is missing", async () => {
    state.adminEnabled = false;
    const res = await (await post(req(body))).json();
    expect(res).toEqual({ ok: true, stored: true });
    expect(state.clientSet).toHaveBeenCalledTimes(1);
    expect(state.clientSet.mock.calls[0][0]).toEqual({
      name: "funnel_events",
      id: `first_session_complete_${UID}`,
    });
    expect(state.clientAdd).not.toHaveBeenCalled();
  });

  it("leaves every other event on the existing add() path", async () => {
    const res = await (await post(req({ event: "trial_started", uid: UID, plan: "monthly" }))).json();
    expect(res).toEqual({ ok: true, stored: true });
    expect(state.add).toHaveBeenCalledTimes(1);
    expect(state.create).not.toHaveBeenCalled();
    expect(state.docIds).toEqual([]);
  });

  it("still answers ok when the admin write fails for another reason", async () => {
    state.create.mockRejectedValue(Object.assign(new Error("PERMISSION_DENIED"), { code: 7 }));
    state.clientSet.mockRejectedValue(new Error("denied"));
    const res = await (await post(req(body))).json();
    expect(res).toEqual({ ok: true, stored: false });
  });
});

describe("workout page fires first_session_complete on the first finished save", () => {
  const page = readFileSync(resolve(__dirname, "../components/WorkoutLog.tsx"), "utf8");
  const persist = page.slice(
    page.indexOf("function persist("),
    page.indexOf("const edit:SetEdit")
  );

  it("gates both calls on isFirstSessionJustFinished with the flip and sessionOne", () => {
    expect(persist).toContain(
      "isFirstSessionJustFinished({ finished, flipped, sessionOne: sessionOneRef.current })"
    );
    expect(persist).toMatch(
      /if \(firstSessionDone\) \{\s*fireFirstSessionComplete\(user\.uid\);\s*trackFirstSessionComplete\(user\.uid\);\s*\}/
    );
  });

  it("fires only after the session save resolves, and never in preview", () => {
    const save = persist.indexOf("await workout.write(");
    const fire = persist.indexOf("fireFirstSessionComplete(user.uid)");
    const preview = persist.indexOf("if (!user || isPreview) return;");
    expect(save).toBeGreaterThan(-1);
    expect(fire).toBeGreaterThan(save);
    expect(preview).toBeGreaterThan(-1);
    expect(preview).toBeLessThan(save);
    expect(persist.slice(fire)).toContain("}).catch(() => setStatus(");
  });

  it("mirrors sessionOne into a ref instead of adding a persistSegments dependency", () => {
    expect(page).toContain(
      "sessionOneRef.current = priorFinished?.id === logDocId && priorFinished.count === 0 && !isPreview;"
    );
    expect(page).toContain(
      "priorFinished?.id === logDocId && priorFinished.count === 0 && !isPreview;"
    );
    expect(page).toContain("[priorFinished, logDocId, isPreview]");
    expect(persist).not.toContain("priorFinished");
    expect(page).toContain("queue.current = queue.current.then");
    expect(page).toContain("const logDocId = workout.id");
  });
});

it("limits a single address to 40 events per minute without affecting another",async()=>{
  const send = (ip:string) => post({...req({event:"trial_started",uid:UID}),headers:new Headers({"x-real-ip":ip})});
  for(let n=0;n<40;n++) expect((await (await send("192.0.2.20")).json()).stored).toBe(true);
  expect((await (await send("192.0.2.20")).json()).error).toBe("rate_limited");
  expect((await (await send("192.0.2.21")).json()).stored).toBe(true);
  expect(state.add).toHaveBeenCalledTimes(41);
});
