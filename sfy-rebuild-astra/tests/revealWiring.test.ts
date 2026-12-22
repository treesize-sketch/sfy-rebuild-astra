import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
const ONBOARDING=readFileSync("src/app/onboarding/page.tsx","utf8");
it("keeps the guest handoff on the reveal until the checkout URL is available",()=>{
    expect(ONBOARDING).toContain("resolveChosenPlan");
    expect(ONBOARDING).toContain("planForReveal");
    expect(ONBOARDING).toContain("revealCta");
    expect(ONBOARDING).not.toContain("/pricing?plan=");
    expect(ONBOARDING).not.toContain("Before the questions");
    expect(ONBOARDING).not.toContain("Talk it through with your coach");
    expect(ONBOARDING).toContain("Ask the coach");
    expect(ONBOARDING).toContain("Other plans");
    const revealGate = ONBOARDING.indexOf("!res.ok || !data.url");
    expect(revealGate).toBeGreaterThan(-1);
    expect(ONBOARDING.indexOf('trackMetaEvent("InitiateCheckout"')).toBeGreaterThan(revealGate);
    expect(ONBOARDING).not.toContain('trackMetaEvent("StartTrial"');
    expect(ONBOARDING).not.toContain('trackMetaEvent("Purchase"');
    expect(ONBOARDING).toContain('fireFunnelEvent("checkout_started"');
    expect(ONBOARDING).toContain('fireFunnelEvent("reveal_viewed"');
    expect(ONBOARDING).toContain("newlyAnsweredOnboardingQuestions");
    const hold = ONBOARDING.indexOf("stayForCheckout.current = true");
    const save = ONBOARDING.indexOf("await persistProfile()");
    expect(hold).toBeGreaterThan(-1);
    expect(save).toBeGreaterThan(hold);
    const finish = ONBOARDING.slice(
      ONBOARDING.indexOf("const finish = async"),
      ONBOARDING.indexOf("// ---------- AUTH SCREEN"),
    );
    expect(finish).toContain('fetch("/api/checkout"');
    expect(finish).toContain("runRevealCheckout");
    expect(finish).toContain("user.getIdToken()");
    expect(finish).toContain("idToken");
    expect(finish).toContain("JSON.stringify({ ...body, ...checkoutFunnelFields() })");
    expect(finish).not.toContain("/pricing");
    expect(finish).not.toContain("/onboarding");
    const paid = finish.slice(finish.indexOf('setPhase("checkout")'));
    expect(paid).not.toContain("router.push");
    expect(paid).toContain("window.location.href = outcome.url");
    expect(finish.indexOf("!res.ok || !data.url")).toBeLessThan(finish.indexOf('trackMetaEvent("InitiateCheckout"'));
    expect(ONBOARDING).not.toContain("OTHER_PLANS_HREF");
    expect(ONBOARDING).not.toContain('router.push("/pricing")');
    expect(ONBOARDING).not.toContain("router.push('/pricing')");
    expect(ONBOARDING).toContain("otherPlanChoices()");
    expect(ONBOARDING).toContain("unchosenPlanTerms()");
    expect(ONBOARDING).toContain("void finish(choice.plan)");
    expect(finish).not.toContain("uid: user.uid");
    expect(finish).toContain("return { ok: true, url: data.url }");
});
