import type { Metadata } from "next";
import { trialEndingEmailContent } from "@/lib/email";
import CheckoutC3Review from "./Review";

// Noindex review surface. The tip is the same component as session one.
// The email block is trialEndingEmailContent from email.ts. It does not send mail.

export const metadata: Metadata = {
  title: "Checkout C3 review",
  robots: { index: false, follow: false },
};

const SAMPLE_END = "2026-10-04T15:00:00.000Z";

export default function CheckoutC3ReviewPage() {
  return (
    <CheckoutC3Review
      monthly={trialEndingEmailContent({ name: "Alex Rivera", plan: "monthly", trialEndsAt: SAMPLE_END })}
      annual={trialEndingEmailContent({ name: "Alex", plan: "annual", trialEndsAt: SAMPLE_END })}
    />
  );
}
