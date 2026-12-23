import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import SnapshotIntro, { snapshotLaterMailto } from "../components/SnapshotIntro";
import { FOUNDER, PRICING, SITE_URL } from "./site";

const WHAT_THIS_IS =
  "A free strength check from Stronger Faster Younger, the coaching app by Derek of Root Force Personal Training in Richmond.";
const TRUST_LINE =
  "Derek Tresize · Plant-based training since 2012 · 1410\u00a0Hull\u00a0St, Richmond.";

function renderIntro() {
  return renderToStaticMarkup(createElement(SnapshotIntro, { onStart: () => undefined }));
}

describe("snapshot intro", () => {
  it("renders the trust line, the three outcomes, and a primary Start", () => {
    const html = renderIntro();
    const hero = html.slice(html.indexOf('data-snapshot-hero="'), html.indexOf('data-snapshot-gets="'));
    const gets = html.slice(html.indexOf('data-snapshot-gets="'), html.indexOf('data-snapshot-trust="'));
    const trust = html.slice(html.indexOf('data-snapshot-trust="'), html.indexOf('data-snapshot-actions="'));
    const actions = html.slice(html.indexOf('data-snapshot-actions="'));

    expect(hero).toContain("text-center");
    expect(hero).toContain("Find out where you actually stand.");
    expect(hero).toContain(WHAT_THIS_IS);
    expect(hero).not.toContain("<h2");

    expect(gets).toContain("text-left");
    expect(gets).not.toContain("text-center");
    expect(gets).toContain(">What you get<");
    expect(gets).toContain("Your score");
    expect(gets).toContain("The one thing to work on first");
    expect(gets).toContain(
      `A plan built for your level, with a ${PRICING.trialDays}-day free trial if you want it`
    );
    expect(gets).not.toMatch(/\$\d/);

    expect(trust).toContain("text-left");
    expect(trust).toContain(TRUST_LINE);
    expect(trust).toContain(`src="${FOUNDER.photo}"`);
    expect(trust).toContain('alt="Derek Tresize"');
    expect(existsSync(new URL(`../../public${FOUNDER.photo}`, import.meta.url))).toBe(true);

    const start = actions.match(/<button[^>]*data-snapshot-cta="start"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    const later = actions.match(/<a[^>]*data-snapshot-cta="later"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
    expect(start).toContain("btn-gold");
    expect(start).toContain("Start");
    expect(start).toContain("min-h-[44px]");
    expect(later).toContain("btn-ghost");
    expect(later).not.toContain("btn-gold");
    expect(later).toContain("Email me this for later");
    expect(later).toContain("min-h-[44px]");
    // Static markup escapes & in the mailto query as &amp;.
    expect(later).toContain(`href="${snapshotLaterMailto().replace(/&/g, "&amp;")}"`);
    expect(actions.indexOf('data-snapshot-cta="start"')).toBeLessThan(
      actions.indexOf('data-snapshot-cta="later"')
    );
    expect(html).not.toMatch(/\$\d/);
    expect(html).not.toMatch(/\bAI\b|machine learning|\bLLM\b/);
  });

  it("emails the snapshot link with mailto, and leaves scoring alone", () => {
    const href = snapshotLaterMailto();
    expect(href.startsWith("mailto:?")).toBe(true);
    expect(decodeURIComponent(href)).toContain(`${SITE_URL}/snapshot`);
    expect(href).not.toContain("/api/lead");
    expect(href).not.toContain("/api/snapshot-capture");

    const page = readFileSync(new URL("../app/snapshot/page.tsx", import.meta.url), "utf8");
    const intro = page.slice(page.indexOf('stage === "intro"'), page.indexOf('stage === "age"'));
    expect(intro).toContain("<SnapshotIntro");
    expect(intro).toContain('fireFunnelEvent("snapshot_started")');
    expect(intro).not.toContain("fireFunnelEvent(\"email_submitted\")");
    const component = readFileSync(new URL("../components/SnapshotIntro.tsx", import.meta.url), "utf8");
    expect(component).not.toContain("fireFunnelEvent");
    expect(component).not.toContain("/api/");
  });
});
