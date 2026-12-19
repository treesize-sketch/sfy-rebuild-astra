// /api/funnel-event stores utm_campaign and utm_content instead of dropping them.

import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  adminEnabled: true,
  add: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminDb: () =>
    state.adminEnabled
      ? {
          collection: () => ({
            add: (data: unknown) => state.add(data),
            doc: () => ({ create: (data: unknown) => state.create(data) }),
          }),
        }
      : null,
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));

vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => ({ name }),
  doc: (_db: unknown, name: string, id: string) => ({ name, id }),
  addDoc: vi.fn(),
  setDoc: vi.fn(),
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
  state.add.mockReset();
  state.add.mockResolvedValue(undefined);
  state.create.mockReset();
  state.create.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("funnel-event route stores utm fields", () => {
  it("writes sanitized utm_campaign and utm_content on a checkout event", async () => {
    const dirty = `ad <1>\n${"x".repeat(200)}`;
    const res = await (
      await post(
        req({
          event: "onboarding_q1",
          source: "fb",
          ts: "2026-10-07T16:00:00.000Z",
          question: "primaryGoal",
          utm_campaign: "  campaign_a  ",
          utm_content: dirty,
          path: "/onboarding",
        })
      )
    ).json();
    expect(res).toEqual({ ok: true, stored: true });
    expect(state.add).toHaveBeenCalledTimes(1);
    const doc = state.add.mock.calls[0][0] as Record<string, unknown>;
    expect(doc).toMatchObject({
      event: "onboarding_q1",
      source: "fb",
      question: "primaryGoal",
      utm_campaign: "campaign_a",
    });
    expect(String(doc.utm_content)).toHaveLength(80);
    expect(String(doc.utm_content).startsWith("ad 1")).toBe(true);
    expect(String(doc.utm_content)).not.toMatch(/[<>\n]/);
    expect(doc.path).toBeUndefined();
    expect(state.create).not.toHaveBeenCalled();
  });

  it("stores the snapshot events and keeps source snapshot_direct", async () => {
    for (const event of [
      "snapshot_view",
      "snapshot_started",
      "snapshot_age_done",
      "results_viewed",
      "email_submitted",
    ]) {
      state.add.mockClear();
      const res = await (
        await post(
          req({
            event,
            source: "snapshot_direct",
            ts: "2026-10-25T13:12:00.000Z",
            anonId: "qa-cloud-agent-snapshot-check",
            utm_campaign: "qa_snapshot_tracking_check",
            path: "/snapshot",
            score: event === "email_submitted" || event === "results_viewed" ? 42 : undefined,
          })
        )
      ).json();
      expect(res).toEqual({ ok: true, stored: true });
      const doc = state.add.mock.calls[0][0] as Record<string, unknown>;
      expect(doc).toMatchObject({
        event,
        source: "snapshot_direct",
        utm_campaign: "qa_snapshot_tracking_check",
        anonId: "qa-cloud-agent-snapshot-check",
      });
      if (event === "snapshot_view") expect(doc.path).toBe("/snapshot");
      else expect(doc.path).toBeUndefined();
    }
  });

  it("stores landing_view with a pathname and omits empty tags", async () => {
    const res = await (
      await post(
        req({
          event: "landing_view",
          source: "ig",
          ts: "2026-10-07T16:00:00.000Z",
          utm_campaign: "   ",
          utm_content: "ad_2",
          path: "/?utm_content=ad_2",
        })
      )
    ).json();
    expect(res).toEqual({ ok: true, stored: true });
    const doc = state.add.mock.calls[0][0] as Record<string, unknown>;
    expect(doc).toMatchObject({
      event: "landing_view",
      source: "ig",
      utm_content: "ad_2",
      path: "/",
    });
    expect(doc).not.toHaveProperty("utm_campaign");
  });

  it("keeps the tags on first_session_complete", async () => {
    const res = await (
      await post(
        req({
          event: "first_session_complete",
          source: "fb",
          ts: "2026-10-07T16:00:00.000Z",
          uid: UID,
          utm_campaign: "campaign_a",
          utm_content: "ad_9",
        })
      )
    ).json();
    expect(res).toEqual({ ok: true, stored: true });
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(state.create.mock.calls[0][0]).toMatchObject({
      event: "first_session_complete",
      source: "fb",
      uid: UID,
      utm_campaign: "campaign_a",
      utm_content: "ad_9",
    });
    expect(state.add).not.toHaveBeenCalled();
  });
});
