import { afterEach, expect, it, vi } from "vitest";
import { sendWeek1Email } from "@/lib/week1Email";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const mail = { to: "ada@example.test", values: { deadHangSeconds: 30 }, score: 70 };

it("reports rejected and unavailable delivery without retrying or leaking the response", async () => {
  const post = vi.fn().mockResolvedValueOnce(new Response("rejected", {status: 503}))
    .mockRejectedValueOnce(new Error("fixture unavailable"));
  vi.stubEnv("SFY_MAIL_EMULATOR", "http://127.0.0.1:4000");
  vi.stubGlobal("fetch", post);
  expect(await sendWeek1Email(mail)).toBe(false);
  expect(post).toHaveBeenCalledTimes(1);
  expect(await sendWeek1Email(mail)).toBe(false);
  expect(post).toHaveBeenCalledTimes(2);
});

it("never sends without the loopback fixture or to a real address", async () => {
  const post = vi.fn();
  vi.stubGlobal("fetch", post);
  vi.stubEnv("SFY_MAIL_EMULATOR", undefined);
  expect(await sendWeek1Email(mail)).toBe(false);
  vi.stubEnv("SFY_MAIL_EMULATOR", "http://127.0.0.1:4000");
  expect(await sendWeek1Email({...mail, to: "ada@example.org"})).toBe(false);
  expect(post).not.toHaveBeenCalled();
});
