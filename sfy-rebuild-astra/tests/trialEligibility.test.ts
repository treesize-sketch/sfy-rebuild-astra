import { expect,it } from "vitest";
import {decideCheckout,readStoredBilling} from "@/lib/checkoutGuard";
import {PLANS} from "@/lib/stripe";
import {PRICING} from "@/lib/site";
import {TRIAL_DAYS} from "@/lib/access";

it("keeps public prices and access duration aligned with the catalog",()=>{
  for(const id of ["monthly","annual","pass"] as const){
    expect(PRICING[id]).toBe(PLANS[id].price);
    expect(PLANS[id].priceId).toBeUndefined();
    expect(PLANS[id].trialDays).toBe(id==="pass"?0:PRICING.trialDays);
  }
  expect(TRIAL_DAYS).toBe(PRICING.trialDays);
});
it.each([{trial:true},{hasHadTrial:true}])("respects legacy trial markers %o",record=>{
  expect(decideCheckout({...readStoredBilling(record),mode:"subscription",subscriptions:[]})).toMatchObject({grantTrial:false});
});
it.each(["unpaid","past_due"])("recovers %s billing without a repeat subscription",status=>{
  const subscriptions=[{id:"sub",customerId:"cus_old",status}];
  expect(decideCheckout({mode:"subscription",subscriptions})).toEqual({action:"portal",customerId:"cus_old"});
  expect(decideCheckout({mode:"payment",subscriptions})).toMatchObject({action:"checkout",grantTrial:false});
});
