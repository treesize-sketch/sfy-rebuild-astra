import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import AddToHomeTip from "../components/AddToHomeTip";
import { ADD_TO_HOME, a2hsDismissKey, shouldShowAddToHome } from "./addToHome";

const BANNED = /—|forget|shame|behind|install app|manifest|service worker|beforeinstallprompt/i;

describe("add to home screen tip", () => {
  it("shows once after session one, and stays hidden after dismiss", () => {
    expect(shouldShowAddToHome({ sessionOne: true, dismissed: false })).toBe(true);
    expect(shouldShowAddToHome({ sessionOne: true, dismissed: true })).toBe(false);
    expect(shouldShowAddToHome({ sessionOne: false, dismissed: false })).toBe(false);
    expect(a2hsDismissKey("abc")).toBe("sfy_a2hs_abc");
  });

  it("keeps the copy optional and free of pressure", () => {
    const blob = [
      ADD_TO_HOME.kicker,
      ADD_TO_HOME.headline,
      ADD_TO_HOME.body,
      ADD_TO_HOME.iphoneTitle,
      ...ADD_TO_HOME.iphone,
      ADD_TO_HOME.androidTitle,
      ...ADD_TO_HOME.android,
      ADD_TO_HOME.dismiss,
    ].join("\n");
    expect(blob).toContain("Keep SFY one tap away");
    expect(blob).toContain("Add to Home Screen");
    expect(blob).toContain("Add to Home screen");
    expect(blob).not.toMatch(BANNED);
  });

  it("renders a quiet dismiss, not a second primary button", () => {
    const html = renderToStaticMarkup(createElement(AddToHomeTip, { onDismiss: () => undefined }));
    expect(html).toContain('data-a2hs="tip"');
    expect(html).toContain("Keep SFY one tap away");
    expect(html).toContain("Not now");
    expect(html).not.toContain("btn-primary");
    expect(html).not.toMatch(/—/);
  });
});

describe("add to home wiring", () => {
  const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

  it("mounts the tip on the first finished session and nowhere else", () => {
    const workout = src("../app/workout/page.tsx");
    expect(workout).toContain("shouldShowAddToHome");
    expect(workout).toContain("<AddToHomeTip");
    expect(workout).not.toContain("beforeinstallprompt");

    const review = src("../app/review/checkout-c3/Review.tsx");
    const reviewPage = src("../app/review/checkout-c3/page.tsx");
    expect(review).toContain("AddToHomeTip");
    expect(review).toContain("SessionOneWin");
    expect(reviewPage).toContain("trialEndingEmailContent");
    expect(reviewPage).toContain("does not send mail");
    expect(review).not.toContain("sendEmail");
    expect(review).not.toContain("api.resend.com");
  });
});
