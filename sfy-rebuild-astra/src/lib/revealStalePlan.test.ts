import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHECKOUT_PLAN_STORAGE_KEY,
  otherPlanChoices,
  planForReveal,
  resolveChosenPlan,
  revealCta,
  type StoredCheckoutPlan,
} from "./checkoutPlan";

// The reveal button follows only this visit's ?plan=. A plan an earlier visit
// left in localStorage (sfy_checkout_plan) must not turn the reveal into a
// pass-only screen for a fresh guest (2026-10-02).

const ONBOARDING = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");

function seededStorage(seed: Record<string, string>) {
  const data = { ...seed };
  return {
    getItem: vi.fn((key: string) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null)),
    setItem: vi.fn((key: string, value: string) => {
      data[key] = value;
    }),
  };
}

/**
 * The page's decision, line for line: queryPlan from the URL with no storage,
 * chosenPlan = queryPlan, then planForReveal and revealCta. The Other plans
 * link shows only when the plan was not explicit.
 */
function revealFor(search: string) {
  const searchParams = new URLSearchParams(search);
  const queryPlan = resolveChosenPlan(searchParams.toString(), null);
  const chosenPlan: StoredCheckoutPlan | null = queryPlan;
  const { plan, explicit } = planForReveal(chosenPlan);
  return { plan, explicit, cta: revealCta(plan), otherPlans: explicit ? [] : otherPlanChoices() };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("reveal ignores a plan stored by an earlier visit", () => {
  it("wires the page to the URL plan only", () => {
    expect(ONBOARDING).toContain("const queryPlan = resolveChosenPlan(searchParams.toString(), null);");
    expect(ONBOARDING).toContain("const chosenPlan = queryPlan;");
    expect(ONBOARDING).toContain("planForReveal(chosenPlan)");
    expect(ONBOARDING).not.toContain("readStoredCheckoutPlan");
    expect(ONBOARDING).not.toContain("storedPlan");
  });

  it("shows the monthly trial with Other plans when storage holds pass and the URL has no plan", () => {
    const storage = seededStorage({ [CHECKOUT_PLAN_STORAGE_KEY]: "pass" });
    vi.stubGlobal("window", { localStorage: storage });
    for (const search of ["", "?source=fb", "?source=direct"]) {
      const r = revealFor(search);
      expect({ plan: r.plan, explicit: r.explicit }).toEqual({ plan: "monthly", explicit: false });
      expect(r.cta.label).toBe("Start my free week");
      expect(r.otherPlans.map((c) => c.plan)).toEqual(["annual", "pass"]);
    }
    expect(storage.getItem).not.toHaveBeenCalled();
  });

  it("still gives the pass when this visit's URL says ?plan=pass", () => {
    vi.stubGlobal("window", { localStorage: seededStorage({ [CHECKOUT_PLAN_STORAGE_KEY]: "monthly" }) });
    const r = revealFor("?plan=pass&source=pricing");
    expect({ plan: r.plan, explicit: r.explicit }).toEqual({ plan: "pass", explicit: true });
    expect(r.cta.label).toBe("Get the 22-week pass, $99 once");
    expect(r.otherPlans).toEqual([]);
  });
});
