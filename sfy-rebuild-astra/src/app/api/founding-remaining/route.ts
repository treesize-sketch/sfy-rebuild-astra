import { stripe } from "@/server/stripe";
import { foundingEnvironment, billingConfig } from "@/server/environment";
import { countFoundingSeats, type FoundingStripeClient, FOUNDING_CAP, remainingFromSeated, seatedOverrideFromEnv } from "@/lib/foundingSeats";

// Only use the loopback fixture until hosted billing is enabled.
export async function GET() {
  let seated = seatedOverrideFromEnv(foundingEnvironment());
  if (seated === null) {
    const config = billingConfig();
    if (config.stripeSecretKey === "sk_test_fixture") {
      const prices = [config.monthly,config.annual,config.pass].flatMap(p=>p.priceId?[p.priceId]:[]);
      try {
        if (prices.length===3) seated = await countFoundingSeats(stripe as unknown as FoundingStripeClient,prices);
      } catch { /* Return the same public outage response as missing configuration. */ }
    }
  }
  if (seated === null) return Response.json({error:"Unavailable"}, { status: 503, headers: {"Cache-Control":"no-store"} });
  return Response.json({ seated, cap: FOUNDING_CAP, remaining: remainingFromSeated(seated) },
    {headers:{"Cache-Control":"no-store"}});
}
