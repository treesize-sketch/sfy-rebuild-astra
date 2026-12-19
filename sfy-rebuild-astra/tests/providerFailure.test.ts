import { createServer } from "node:http";
import { once } from "node:events";
import { expect, it, vi } from "vitest";
import { CANON_METHOD, CANON_VOICE } from "@/lib/canon";
import { generateChecked, memberVoice } from "@/server/gemini";
import { serveSession } from "@/server/session";
import { geminiEmulator } from "@/server/environment";

const base = { blockKey: "push", weekInBlock: 1, dayId: 0, tier: "efficient" };
const markdown = "## WEEK 1\n### Monday\n- **A. Bench Press** — 3x8, rest 90s";
const sources = { push_efficient: markdown };
const lift = { name: "Bench Press", role: "accessory", sets: 3, targetReps: 8, rest: "90s", cue: "", prTracked: false };
const reply = JSON.stringify({ exercises: [lift] });

it("retries a transient error through the SDK with only the authored day and canon", async () => {
  const prompts: string[] = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    prompts.push(JSON.parse(body).contents[0].parts[0].text);
    res.setHeader("Content-Type", "application/json");
    if (prompts.length === 1) {
      res.writeHead(503);
      res.end(JSON.stringify({ error: { message: "temporary" } }));
    } else res.end(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: reply }] } }] }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const addr = server.address();
    if (!addr || typeof addr === "string") throw Error("No emulator port");
    vi.stubEnv("GEMINI_EMULATOR_URL", "http://127.0.0.1:" + addr.port);
    const response = await serveSession({ ...base, private: "never forward this" }, sources);
    expect(prompts).toHaveLength(2);
    expect(prompts[0]).toContain(CANON_METHOD);
    expect(prompts[0]).toContain(CANON_VOICE);
    expect(prompts[0]).toContain("Bench Press");
    expect(prompts[0]).not.toContain("never forward this");
    expect((await response.json()).session.exercises[0].sets).toHaveLength(3);
  } finally {
    server.close();
    server.closeAllConnections();
    vi.unstubAllEnvs();
  }
});

it("rejects off-device configuration and degrades on missing credentials", async () => {
  expect(() => geminiEmulator({ GEMINI_EMULATOR_URL: "https://example.com" })).toThrow();
  const response = await serveSession(base, sources, () => undefined);
  expect(response.status).toBe(502);
  const fallback = await response.json();
  expect(fallback.days).toHaveLength(1);
  expect(memberVoice(fallback.message)).toBe(true);
});

it("bounds timeouts, aborts both calls and does not retry a permanent failure", async () => {
  const slow = vi.fn(() => new Promise<string>(() => {}));
  const signals: AbortSignal[] = [];
  expect(await generateChecked((_, signal) => { signals.push(signal); return slow(); }, "", String, 5)).toBeNull();
  expect(slow).toHaveBeenCalledTimes(2);
  expect(signals.every(s => s.aborted)).toBe(true);
  const rejected = vi.fn().mockRejectedValue({ status: 403 });
  expect(await generateChecked(rejected, "", String)).toBeNull();
  expect(rejected).toHaveBeenCalledTimes(1);
});

it("keeps the three-lift threshold and nonempty bookend exceptions", async () => {
  const extra = "\n- **B. Cable Curl** — 2x12\n- **C. Leg Press** — 3x8";
  const provider = vi.fn();
  for (const blockKey of ["push", "assessment", "retest"]) {
    const content = blockKey === "push" ? markdown + extra : markdown;
    const body = await (await serveSession({ ...base, blockKey }, {
      push_efficient: content, assessment: content, retest: content,
    }, provider)).json();
    expect(body.source).toBe("parsed");
  }
  expect(provider).not.toHaveBeenCalled();
  await serveSession(base, { push_efficient: markdown + extra.split("\n- **C")[0] }, provider);
  expect(provider).toHaveBeenCalledTimes(1);
});

it("rejects malformed output, invented rows and leaked implementation language", async () => {
  for (const value of ["bad", "{}", ...[{ name: "Row" }, { sets: 2 }, { rest: "60s" }, { cue: "AI-powered" }]
    .map(change => JSON.stringify({ exercises: [{ ...lift, ...change }] }))]) {
    const fake = vi.fn().mockResolvedValue(value);
    expect((await serveSession(base, sources, () => fake)).status).toBe(502);
    expect(fake).toHaveBeenCalledTimes(2);
  }
  for (const term of ["AI", "machine learning", "LLM", "model", "algorithm", "data center"]) expect(memberVoice(term)).toBe(false);
  expect(memberVoice("Spotter is your coach.")).toBe(true);
});

it("rejects an incomplete transcription even when the parser also missed the extra lift", async () => {
  const source = markdown + "\n- Cable Curl 2x12, rest 60s";
  const partial = vi.fn().mockResolvedValue(reply);
  const result = await serveSession(base, { push_efficient: source }, () => partial);
  expect(result.status).toBe(502);
  expect(partial).toHaveBeenCalledTimes(2);
  const complete = vi.fn().mockResolvedValue(JSON.stringify({ exercises: [
    lift, { ...lift, name: "Cable Curl", sets: 2, targetReps: 12, rest: "60s" },
  ] }));
  const recovered = await serveSession(base, { push_efficient: source }, () => complete);
  expect((await recovered.json()).session.exercises).toHaveLength(2);
});
