import { expect, it, vi } from "vitest";
import { POST, maxDuration } from "@/app/api/session/route";
import { serveSession } from "@/server/session";
import { createRateLimiter } from "@/server/rateLimit";
import { memberVoice } from "@/server/gemini";

const selection = { blockKey: "push", weekInBlock: 1, tier: "efficient" };
const request = (body: unknown, ip = "127.0.0.2") => POST(new Request("http://localhost/api/session", {
  method: "POST", headers: { "x-real-ip": ip }, body: JSON.stringify(body),
}));

it("lists and serves every standard, beginner, assessment, retest and Engine day without a provider", async () => {
  const provider = vi.fn();
  let total = 0;
  for (const blockKey of ["assessment", "push", "pull", "engine", "drive", "balance", "retest"]) {
    const book = ["assessment", "retest"].includes(blockKey);
    const tiers = book || blockKey === "engine" ? ["efficient"] : ["efficient", "optimal"];
    const kits = ["push", "pull"].includes(blockKey) ? [undefined, "full_gym", "home_basic"] : [undefined];
    for (const equipmentTier of kits) for (const tier of equipmentTier ? ["efficient"] : tiers) {
      for (let weekInBlock = 1; weekInBlock <= (book ? 1 : 4); weekInBlock++) {
        const input = { blockKey, weekInBlock, tier, equipmentTier, onRamp: !!equipmentTier };
        const { days } = await (await serveSession(input, undefined, provider)).json();
        for (const { id } of days) {
          const response = await serveSession({ ...input, dayId: id }, undefined, provider);
          const body = await response.json();
          expect(body.source, JSON.stringify(input)).toBe(blockKey === "engine" ? "engine-data" : "parsed");
          if (blockKey === "engine") expect(body.session.segments).toHaveLength(6);
          else expect(body.session.exercises.length).toBeGreaterThan(0);
          total++;
        }
      }
    }
  }
  expect(total).toBe(112 + 40 + 7 + 12);
  expect(provider).not.toHaveBeenCalled();
});

it("preserves open targets, slot boundaries and on-ramp regressions in the HTTP response", async () => {
  expect(maxDuration).toBe(60);
  const first = await (await request({ ...selection, tier: "optimal", weekInBlock: 4, dayId: 0 })).json();
  expect(first.session.exercises).toContainEqual(expect.objectContaining({
    name: "Weighted Pull-Up", sets: expect.arrayContaining([expect.objectContaining({ targetReps: 0, repsText: "AMRAP" })]),
  }));
  const drive = await (await request({ ...selection, blockKey: "drive", tier: "optimal", dayId: 2 })).json();
  expect(drive.session.exercises).toContainEqual(expect.objectContaining({ name: "Flat Barbell Bench", pairSlot: expect.any(Number) }));
  const ramp = await (await request({ ...selection, equipmentTier: "home_basic", onRamp: true, regressionsOn: true, dayId: 0 })).json();
  expect(ramp.session.exercises).toContainEqual(expect.objectContaining({ name: "Snap-Down" }));
});

it("limits request size, coordinates and input types before accessing sources", async () => {
  for (const invalid of [{ tier: "x" }, { dayId: -1 }, { weekInBlock: 5 }, { onRamp: "false" }, { blockKey: "__proto__" }]) {
    expect((await request({ ...selection, ...invalid })).status).toBe(400);
  }
  expect((await request("x".repeat(5000))).status).toBe(413);
  expect((await request({ ...selection, dayId: 77 })).status).toBe(404);
  expect((await request({ ...selection, blockKey: "engine", dayId: 9 })).status).toBe(404);
});

it("scopes limits by route and IP and expires the window", async () => {
  let time = 0;
  const limit = createRateLimiter(() => time, 2);
  const opts = { key: "a", windowMs: 2000, limit: 1 };
  const req = new Request("http://localhost");
  expect(limit(req, opts).ok).toBe(true);
  expect(limit(req, opts)).toMatchObject({ ok: false, retryAfter: 2 });
  expect(limit(req, { ...opts, key: "b" }).ok).toBe(true);
  expect(limit(req, { ...opts, key: "c" }).ok).toBe(false);
  time = 2000;
  expect(limit(req, opts).ok).toBe(true);
  for (let i = 0; i < 60; i++) expect((await request(selection, "127.0.0.3")).status).toBe(200);
  const limited = await request(selection, "127.0.0.3");
  expect(limited.status).toBe(429);
  expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  expect((await request(selection, "127.0.0.4")).status).toBe(200);
  expect(memberVoice(JSON.stringify(await limited.json()))).toBe(true);
});
