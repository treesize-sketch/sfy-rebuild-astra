"use client";

// MarketingNav — the persistent public nav (audit D2.4).
//
// The homepage had no nav at all: /pricing was reachable only by scrolling to
// the secondary CTA, and /about, /features and /customers were genuine 404s. The
// app's own chrome is the bottom tab bar in AppNav, which is deliberately hidden
// on these routes — so marketing needed its own, and this is it.
//
// Only routes that actually exist are linked. Nothing here points at a 404.

import Link from "next/link";
import { usePathname } from "next/navigation";

const SHOW_ON_PREFIXES = ["/", "/pricing", "/about", "/faq", "/vs"];

const LINKS = [
  { href: "/snapshot", label: "Snapshot" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  // Added 2026-08-14 (audit action plan 9): /faq is now its own indexable page,
  // and an internal link from every marketing page is what makes it crawlable.
  { href: "/faq", label: "FAQ" },
];

export default function MarketingNav() {
  const pathname = usePathname() || "/";
  const show =
    pathname === "/" || SHOW_ON_PREFIXES.some((p) => p !== "/" && pathname.startsWith(p));
  if (!show) return null;

  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur"
      style={{ background: "rgba(6,36,23,0.82)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}
    >
      <nav className="max-w-4xl mx-auto flex items-center justify-between px-4 h-14">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={24} height={24} style={{ borderRadius: 6 }} />
          {/* Wordmark hidden below sm: at 375px "SFY Coach" plus three links
              collides. The logo alone still gets you home. */}
          <span className="text-sm whitespace-nowrap hidden sm:inline">SFY Coach</span>
        </Link>
        {/* Five links. gap-4 (1rem, and the root font is 112.5%) puts the last
            link past a 320px viewport — measured scrollWidth 335. gap-2 only
            under 360px pulls that edge back inside 320. 360px and up keep
            gap-4; sm+ stays gap-5. The wordmark is already hidden below sm.
            Measure before adding a sixth. */}
        <div className="flex items-center gap-2 min-[360px]:gap-4 sm:gap-5">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`text-sm ${pathname === l.href ? "opacity-100" : "opacity-65 hover:opacity-100"}`}
            >
              {l.label}
            </Link>
          ))}
          {/* Same href the homepage link used: /onboarding?login=true. Returning
              members were told to scroll a marketing page to find sign-in; the nav
              is where every other site puts it, and it is on every marketing route
              now, not just the homepage. */}
          <Link
            href="/onboarding?login=true"
            className="text-sm opacity-65 hover:opacity-100 whitespace-nowrap"
          >
            Sign in
          </Link>
        </div>
      </nav>
    </header>
  );
}
