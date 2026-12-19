"use client";

// MarketingFooter — audit D5.3 (3/4) and D2.3 (4/5), 2026-08-14.
//
// D5.3's held-back point: "the three /vs pages are listed in the sitemap but
// could not be fetched at content depth in this pass." They prerender fine — the
// problem is that nothing on the site linked to them, so a crawler only ever met
// them as bare sitemap entries with no internal path in. This is that path in.
//
// Same route rule as MarketingNav: public marketing surfaces only, never the
// signed-in app, which has its own bottom tab bar.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { COMPARISONS } from "@/data/comparisons";
import { FOUNDER, SITE_NAME } from "@/lib/site";

const SHOW_ON_PREFIXES = ["/pricing", "/about", "/faq", "/vs"];

export default function MarketingFooter() {
  const pathname = usePathname() || "/";
  const show =
    pathname === "/" || SHOW_ON_PREFIXES.some((p) => pathname.startsWith(p));
  if (!show) return null;

  return (
    <footer
      className="w-full mt-20"
      style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}
    >
      <div className="max-w-4xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
        <div>
          <h2 className="font-bold mb-3 opacity-90">Start</h2>
          <ul className="space-y-2 opacity-65">
            <li><Link href="/snapshot" className="hover:opacity-100">Youthspan Snapshot</Link></li>
            <li><Link href="/pricing" className="hover:opacity-100">Pricing</Link></li>
            <li><Link href="/onboarding" className="hover:opacity-100">Start the program</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="font-bold mb-3 opacity-90">Read first</h2>
          <ul className="space-y-2 opacity-65">
            <li><Link href="/faq" className="hover:opacity-100">FAQ</Link></li>
            <li><Link href="/about" className="hover:opacity-100">About SFY Coach</Link></li>
            <li>
              <Link href="/faq#software-vs-human" className="hover:opacity-100">
                Software vs a person
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-bold mb-3 opacity-90">Compare</h2>
          <ul className="space-y-2 opacity-65">
            {COMPARISONS.map((c) => (
              <li key={c.slug}>
                <Link href={`/vs/${c.slug}`} className="hover:opacity-100">
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-bold mb-3 opacity-90">The coach</h2>
          <ul className="space-y-2 opacity-65">
            <li className="opacity-80">{FOUNDER.name}</li>
            {FOUNDER.links.map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noopener noreferrer" className="hover:opacity-100">
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              {/* Verified at 375px on 2026-08-14 (audit D2.5): the raw address
                  is 186px wide and this column is ~171px, which put 17px of
                  horizontal scroll on every page of the site. */}
              <a href="mailto:derek@rootforcept.com" className="hover:opacity-100 break-all">
                Email Derek
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 pb-10 text-xs opacity-40">
        v1.0 · updated Sep 2026. Not medical advice; if something is injured, see someone who
        can put hands on it first.
      </div>
    </footer>
  );
}
