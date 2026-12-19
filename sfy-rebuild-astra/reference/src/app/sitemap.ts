import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Audit D5.3: /sitemap.xml 404'd. Public marketing routes only — the app tabs are
// disallowed in robots.ts.
const ROUTES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/snapshot", priority: 0.9 },
  { path: "/pricing", priority: 0.8 },
  { path: "/about", priority: 0.7 },
  // Added 2026-08-14 (action plan 9): the FAQ now has its own indexable URL, so
  // "is SFY a template" / "does SFY charge after the trial" can land on the answer
  // instead of on a pricing page that has to be scrolled.
  { path: "/faq", priority: 0.7 },
  // Sarvita is the audit's closest-ICP competitor and the intent it says SFY
  // misses entirely, so it outranks the other three comparisons.
  { path: "/vs/sarvita", priority: 0.65 },
  { path: "/vs/younger", priority: 0.6 },
  { path: "/vs/vora", priority: 0.6 },
  { path: "/vs/diy", priority: 0.6 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority: r.priority,
  }));
}
