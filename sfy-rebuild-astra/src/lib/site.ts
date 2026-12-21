import { PLANS } from "./stripe";

export const PRICING = {
  monthly: PLANS.monthly.price,
  annual: PLANS.annual.price,
  pass: PLANS.pass.price,
  foundingCap: 25,
  currency: "USD",
  trialDays: PLANS.monthly.trialDays,
} as const;
