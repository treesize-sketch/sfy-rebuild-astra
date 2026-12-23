// FaqBlock — renders an FAQ list and its FAQPage JSON-LD together, so the
// structured data can never drift from what's on the page (audit D1.4 + D5.5).

import type { Faq } from "@/data/faq";

export default function FaqBlock({
  items,
  heading = "Questions people ask before they start",
}: {
  items: Faq[];
  heading?: string;
}) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <section className="card mt-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
      />
      <h2 className="font-bold mb-4">{heading}</h2>
      <div className="space-y-5">
        {items.map((f) => (
          // id is the deep-link target for the homepage's early-access banner and
          // Spotter line; scroll-mt keeps the sticky MarketingNav from covering
          // the answer someone just followed a link to.
          <div key={f.q} id={f.id} className="scroll-mt-20">
            <h3 className="text-sm font-bold mb-1">{f.q}</h3>
            <p className="text-sm opacity-75" style={{ lineHeight: 1.6 }}>
              {f.a}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
