import { GoogleGenerativeAI } from "@google/generative-ai";
import { geminiEmulator } from "./environment";

export type Generate = (prompt: string, signal: AbortSignal) => Promise<string>;

// A loopback integration server is the only destination allowed in the rebuild.
export function briefProvider(image?:{mimeType:string;data:string}): Generate | undefined {
  const baseUrl = geminiEmulator();
  if (!baseUrl) return;
  const model = new GoogleGenerativeAI("local-fixture").getGenerativeModel({
    model: "gemini-2.5-flash", generationConfig: { responseMimeType: "application/json" },
  }, { baseUrl });
  return async (prompt, signal) => (await model.generateContent(image ? [{text:prompt},{inlineData:image}] : prompt, { signal })).response.text();
}

export function memberVoice(text: string) {
  return !/\b(?:a[.\s-]*i|artificial intelligence|machine[\s-]+learning|llms?|models?|algorithms?|data[\s-]*cent(?:er|re)s?)\b/i.test(text.normalize("NFKC"));
}

// Bound both attempts even when an adapter does not honor cancellation.
export async function generateChecked<T>(generate: Generate | undefined, prompt: string,
  validate: (data: unknown) => T | null, timeoutMs = 12000): Promise<T | null> {
  if (!generate) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const result = await Promise.race([
        generate(prompt, controller.signal),
        new Promise<never>((_, reject) => controller.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true })),
      ]);
      if (result.length > 64000) continue;
      const raw = result.trim().replace(/^\x60{3}(?:json)?/i, "").replace(/\x60{3}$/, "");
      const checked = validate(JSON.parse(raw));
      if (checked !== null) return checked;
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      if (status && status >= 400 && status < 500 && status !== 429 && status !== 408) break;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
