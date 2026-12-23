import Link from "next/link";
import type { Comparison } from "@/data/comparisons";
import FaqBlock from "@/components/FaqBlock";
import { readServiceConfig } from "@/server/environment";
const SITE_URL = readServiceConfig().appUrl ?? "http://localhost:3000";

// Shared shell for /vs/[competitor] (audit D5.3, D1.4). Leads with what the other
// product is good at and who should pick it, before making SFY's case — a
// comparison page that only flatters itself converts worse and ages badly.
export default function ComparisonPage({ c }: { c: Comparison }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold mb-4">{c.title}</h1>

      <p className="opacity-80 mb-6" style={{ lineHeight: 1.6 }}>
        {c.theirStrength}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div className="card text-left">
          <h2 className="font-bold mb-2">Pick {c.name} if</h2>
          <p className="text-sm opacity-75" style={{ lineHeight: 1.6 }}>{c.pickThemIf}</p>
        </div>
        <div className="card text-left" style={{ borderColor: "var(--sfy-lime)", borderWidth: 2 }}>
          <h2 className="font-bold mb-2">Pick SFY Coach if</h2>
          <p className="text-sm opacity-75" style={{ lineHeight: 1.6 }}>{c.pickSfyIf}</p>
        </div>
      </div>

      <h2 className="font-bold mb-3">Side by side</h2>
      {/* Phone: rows stack (see .compare-table in globals.css) so the card
          does not scroll sideways. sm+ is the three-column table. */}
      <div className="card compare-table-wrap">
        <table className="compare-table w-full text-sm" style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr className="text-left opacity-50">
              <th className="py-2 pr-4 font-normal"> </th>
              <th className="py-2 pr-4 font-bold" style={{ color: "var(--sfy-lime)" }}>SFY Coach</th>
              <th className="py-2 font-normal">{c.name}</th>
            </tr>
          </thead>
          <tbody>
            {c.rows.map((r) => (
              <tr key={r.attribute} style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                <th scope="row" className="py-3 pr-4 text-left font-bold align-top opacity-70">
                  {r.attribute}
                </th>
                <td className="py-3 pr-4 align-top" data-col="SFY Coach">{r.sfy}</td>
                <td className="py-3 align-top opacity-70" data-col={c.name}>{r.them}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs opacity-45 mt-3">
        Everything in the {c.name} column is what they say about themselves on their own site, as of
        August 2026. If we&apos;ve got something wrong, tell us and we&apos;ll fix it.
      </p>

      <FaqBlock items={c.faq} heading={`${c.title} — questions`} />

      <div className="flex flex-wrap gap-4 mt-8">
        <Link href="/snapshot" className="btn-gold px-6 py-3">
          Take the free Youthspan Snapshot →
        </Link>
        <Link href="/pricing" className="btn-ghost px-6 py-3">
          See pricing
        </Link>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: c.title,
            description: c.metaDescription,
            url: `${SITE_URL}/vs/${c.slug}`,
          }),
        }}
      />
    </div>
  );
}
