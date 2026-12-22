import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PRICING } from "@/lib/site";

// Keep the archived template outside public. Only serve same-origin links and assets.
export async function week1Response() {
  const template = await readFile(join(process.cwd(), "templates/week1.html"), "utf8");
  const html = template
    .replace(/^<link [^>]*fonts\.googleapis\.com.*$/gm, "")
    .replace(/^<script defer src="\/_vercel\/insights\/script\.js".*$/gm, "")
    .replaceAll("https://sfy-coach.vercel.app/", "/")
    .replace("7-day free trial", PRICING.trialDays + "-day free trial")
    .replace("$19 a month", "$" + PRICING.monthly + " a month")
    .replace("$159 a year", "$" + PRICING.annual + " a year")
    .replace("$99, one payment", "$" + PRICING.pass + ", one payment")
    .replace("first 25 members", "first " + PRICING.foundingCap + " members");
  return new Response(html, { headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'",
  } });
}
