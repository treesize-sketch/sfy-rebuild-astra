export type PlanId = "monthly" | "annual" | "pass";

export const PLANS: Record<PlanId, {
  priceId: string | undefined;
  name: string;
  price: number;
  /** Historical rates only for the private, approximate revenue report. */
  legacyReportPrice: number;
  interval: "month" | "year" | "one_time";
  trialDays: number;
  mode: "subscription" | "payment";
  blurb: string;
}> = {
  monthly: {
    priceId: undefined,
    name: "Monthly",
    price: 19,
    legacyReportPrice: 22,
    interval: "month",
    trialDays: 7,
    mode: "subscription",
    blurb: "Full access, billed monthly. Cancel anytime.",
  },
  annual: {
    priceId: undefined,
    name: "Annual",
    price: 159,
    legacyReportPrice: 189,
    interval: "year",
    trialDays: 7,
    mode: "subscription",
    blurb: "Best value — about $13.25/mo. Over three months free vs monthly.",
  },
  pass: {
    // One-time 22-week Program Pass. Server-only env — never NEXT_PUBLIC_.
    priceId: undefined,
    name: "22-Week Program Pass",
    price: 99,
    legacyReportPrice: 0,
    interval: "one_time",
    trialDays: 0,
    mode: "payment",
    blurb:
      "One-time access to Derek's full 22-week program, daily session adjustments, and a Youthspan retest at Week 22. No subscription. $99.",
  },
};
