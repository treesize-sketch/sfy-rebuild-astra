"use client";

// Review surface for Checkout C3. Same session-one win and home-screen tip the
// workout shows after the first finished session. The email block is the
// template only. This page does not send mail.

import SessionOneWin from "@/components/SessionOneWin";
import AddToHomeTip, { useAddToHomeDismissed } from "@/components/AddToHomeTip";
import { clearAddToHomeDismissed, shouldShowAddToHome } from "@/lib/addToHome";
import { sessionOneCtaLabel } from "@/lib/postSignup";

const REVIEW_UID = "checkout-c3-review";

type MailPreview = { subject: string; text: string; html: string };

export default function CheckoutC3Review({
  monthly,
  annual,
}: {
  monthly: MailPreview;
  annual: MailPreview;
}) {
  const addToHome = useAddToHomeDismissed(REVIEW_UID);
  const showTip = shouldShowAddToHome({ sessionOne: true, dismissed: addToHome.dismissed });

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <SessionOneWin
        sets={8}
        movements={4}
        ctaLabel={sessionOneCtaLabel(false)}
        onCta={() => undefined}
      />
      {showTip ? <AddToHomeTip onDismiss={addToHome.dismiss} /> : null}

      <section className="card-light mt-8" id="trial-reminder-email" data-trial-email="preview">
        <h2 className="font-extrabold text-lg">Trial reminder email</h2>
        <p className="text-sm mt-1" style={{ opacity: 0.75, lineHeight: 1.45 }}>
          Preview only. This page does not send mail. Stripe sends this about three days before a free week ends. The email itself does not name a day count.
        </p>
        <EmailPreview title="Monthly" mail={monthly} />
        <EmailPreview title="Annual" mail={annual} />
        <button
          type="button"
          className="text-sm mt-4"
          style={{ background: "none", border: 0, padding: 0, minHeight: 44, cursor: "pointer", color: "inherit" }}
          onClick={() => clearAddToHomeDismissed(REVIEW_UID)}
        >
          Show the tip again
        </button>
      </section>
    </div>
  );
}

function EmailPreview({
  title,
  mail,
}: {
  title: string;
  mail: { subject: string; text: string; html: string };
}) {
  return (
    <div className="mt-5">
      <h3 className="font-bold">{title}</h3>
      <p className="text-sm mt-1">
        <span className="font-bold">Subject:</span> {mail.subject}
      </p>
      <pre
        className="text-sm mt-2"
        style={{ whiteSpace: "pre-wrap", lineHeight: 1.45, fontFamily: "inherit" }}
      >
        {mail.text}
      </pre>
      <div
        className="mt-3"
        style={{ background: "#fff", borderRadius: 12, overflow: "hidden" }}
        dangerouslySetInnerHTML={{ __html: mail.html }}
      />
    </div>
  );
}
