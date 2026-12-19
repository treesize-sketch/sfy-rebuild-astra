import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import {
  FOUNDING_CAP,
  countFoundingSeats,
  foundingPriceIdsFromEnv,
  remainingFromSeated,
  seatedOverrideFromEnv,
  type FoundingStripeClient,
} from "@/lib/foundingSeats";

// Live founding remaining for /pricing.
// Source of truth: Stripe (see foundingSeats.ts). Soft-fail with 503 so the
// client keeps FOUNDING_LINE_STATIC — never a guessed number.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function stripeAsFoundingClient(): FoundingStripeClient {
  // Stripe's generated Invoice/Session types are a superset of Seat* — we
  // only read the fields foundingSeats.ts names.
  return stripe as unknown as FoundingStripeClient;
}

export async function GET() {
  try {
    const override = seatedOverrideFromEnv();
    const seated =
      override ?? (await countFoundingSeats(stripeAsFoundingClient(), foundingPriceIdsFromEnv()));
    const remaining = remainingFromSeated(seated);
    return NextResponse.json(
      { seated, cap: FOUNDING_CAP, remaining },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    console.error("founding-remaining:", err);
    return NextResponse.json(
      { error: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
