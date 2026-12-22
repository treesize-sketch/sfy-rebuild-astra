import { afterEach, expect, it, vi } from "vitest";
import { GET } from "@/app/week1/route";
import { GET as legacy } from "@/app/week1/index.html/route";
import { sendWeek1Email, trialLinksIn } from "@/lib/week1Email";
import { week1Tracks } from "@/lib/week1Page";
import { PRICING } from "@/lib/site";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("serves the authored tracks at both addresses and keeps every link local", async () => {
  const page = await GET();
  const html = await page.text();
  expect(await (await legacy()).text()).toEqual(html);
  expect(page.headers.get("Content-Type")).toContain("text/html");
  expect(html).not.toMatch(/sfy-coach\.vercel|fonts\.googleapis|_vercel\/insights/);
  expect(html).toContain('href="/onboarding?plan=monthly');
  expect(html).toContain("$" + PRICING.monthly + " a month");
  expect(html).toContain("$" + PRICING.annual + " a year");
  expect(html).toContain("$" + PRICING.pass + ", one payment");
  expect(JSON.parse(html.match(/id="week1-data">(.+?)<\/script>/)![1])).toEqual(week1Tracks());
});

it("sends one synthetic message with the selected track and token", async () => {
  vi.stubEnv("SFY_MAIL_EMULATOR", "http://127.0.0.1:4444");
  const post = vi.fn<(url: string, options: RequestInit) => Promise<Response>>().mockResolvedValue(new Response("{}"));
  vi.stubGlobal("fetch", post);
  const handoffId = "abcdefghijABCDEFGHIJ_-12";
  expect(await sendWeek1Email({ to: "guest@example.test", score: 64, tier: "efficient", values: {deadHangSeconds: 15}, handoffId })).toBe(true);
  expect(post).toHaveBeenCalledOnce();
  const [url, request] = post.mock.calls[0];
  expect(url).toBe("http://127.0.0.1:4444/emails");
  expect(request.redirect).toBe("error");
  const mail = JSON.parse(String(request.body));
  expect(mail.text).toContain("Three sessions");
  expect(trialLinksIn(mail.text)).toHaveLength(1);
  expect(trialLinksIn(mail.text)[0]).toContain(handoffId);
});
