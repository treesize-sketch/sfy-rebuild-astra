"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// App chrome nav. Hidden on public / marketing / booth routes so those stay clean
// (the Root Force booth page at /train must not show SFY app chrome).
const HIDE_ON = ["/", "/onboarding", "/train", "/pricing", "/welcome", "/snapshot", "/about", "/faq", "/faqs", "/review/checkout-c3"];
// Marketing prefixes added with the /vs comparison pages (site audit 2026-08-13).
const HIDE_ON_PREFIX = ["/vs/", "/faq"];

// v3-style bottom tab bar: icon + tiny label, active = lime.
const TABS: { href: string; label: string; icon: React.ReactNode }[] = [
  {
    href: "/dashboard",
    label: "Today",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V21h14V9.5" />
      </svg>
    ),
  },
  {
    href: "/workout",
    label: "Workout",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />
      </svg>
    ),
  },
  {
    href: "/nutrition",
    label: "Nutrition",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 7c-4 0-6.5 2.5-6.5 6 0 4 3 8 6.5 8s6.5-4 6.5-8c0-3.5-2.5-6-6.5-6Z" />
        <path d="M12 7c0-2.5 1.5-4 4-4" />
      </svg>
    ),
  },
  {
    href: "/longevity",
    label: "Youthspan",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.1a5 5 0 1 1 7.5 6.5Z" />
        <path d="M7 12h3l1.5-3 2 5L15 12h2" />
      </svg>
    ),
  },
  {
    href: "/community",
    label: "Community",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c.7-3.2 3.3-5 6.5-5s5.8 1.8 6.5 5" />
        <circle cx="17.5" cy="9.5" r="2.5" />
        <path d="M16.5 15.2c2.6.3 4.4 1.9 5 4.3" />
      </svg>
    ),
  },
  {
    href: "/chat",
    label: "Spotter",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.3-4.1-1L3 20l1.1-5A8.5 8.5 0 1 1 21 11.5Z" />
      </svg>
    ),
  },
];

export default function AppNav() {
  const pathname = usePathname() || "/";
  if (HIDE_ON.includes(pathname) || HIDE_ON_PREFIX.some((p) => pathname.startsWith(p))) return null;

  return (
    <>
      {/* v3-style bottom tab bar */}
      <nav className="sfy-tabbar">
        {TABS.map((t) => {
          const active = pathname === t.href || pathname.startsWith(t.href + "/");
          return (
            <Link aria-current={active ? "page" : undefined} key={t.href} href={t.href} data-tour={`tab-${t.href.slice(1)}`} className={`sfy-tab${active ? " active" : ""}`}>
              {t.icon}
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
