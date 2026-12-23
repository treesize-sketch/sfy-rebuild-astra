import type { Faq, FaqGroup } from "@/data/faq";
import OpenHashDetails from "@/components/OpenHashDetails";

function FaqItems({ items, open = false }: { items: Faq[]; open?: boolean }) {
  return (
    <div>
      {items.map((f) => (
        <details key={f.q} id={f.id} open={open || undefined} className="faq-item scroll-mt-20">
          <summary>{f.q}</summary>
          <p className="text-sm opacity-75 pb-3" style={{ lineHeight: 1.6 }}>
            {f.a}
          </p>
        </details>
      ))}
    </div>
  );
}

export default function FaqGroups({
  groups,
  collapseAfterFirst = false,
}: {
  groups: FaqGroup[];
  /** First group stays open. Later groups sit under one collapsed "More questions". */
  collapseAfterFirst?: boolean;
}) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((g) =>
      g.items.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    ),
  };

  const lead = collapseAfterFirst ? groups[0] : null;
  const rest = collapseAfterFirst ? groups.slice(1) : groups;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
      />
      <OpenHashDetails />
      {lead ? (
        <section id={lead.id} className="card mt-6 text-left scroll-mt-20">
          {lead.title ? <h2 className="font-bold mb-1">{lead.title}</h2> : null}
          <FaqItems items={lead.items} open />
        </section>
      ) : null}
      {collapseAfterFirst && rest.length > 0 ? (
        <details className="card mt-6 text-left">
          <summary className="font-bold cursor-pointer">More questions</summary>
          {rest.map((g) => (
            <section key={g.id} id={g.id || undefined} className="scroll-mt-20 mt-4">
              {g.title ? <h2 className="font-bold mb-1">{g.title}</h2> : null}
              <FaqItems items={g.items} />
            </section>
          ))}
        </details>
      ) : (
        rest.map((g) => (
          <section key={g.id} id={g.id} className="card mt-6 text-left scroll-mt-20">
            {g.title ? <h2 className="font-bold mb-1">{g.title}</h2> : null}
            <FaqItems items={g.items} />
          </section>
        ))
      )}
    </>
  );
}
