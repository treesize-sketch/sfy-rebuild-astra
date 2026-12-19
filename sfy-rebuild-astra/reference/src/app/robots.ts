import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Audit D5.3: /robots.txt 404'd, so crawlers had no guidance and no pointer to a
// sitemap. Named AI crawlers are allowed explicitly — the D5.5 finding is that AI
// assistants currently have nothing to read about SFY.
export default function robots(): MetadataRoute.Robots {
  const allowAll = { allow: "/", disallow: PRIVATE_PATHS };

  return {
    rules: [
      { userAgent: "*", ...allowAll },
      { userAgent: "GPTBot", ...allowAll },
      { userAgent: "OAI-SearchBot", ...allowAll },
      { userAgent: "ChatGPT-User", ...allowAll },
      { userAgent: "ClaudeBot", ...allowAll },
      { userAgent: "Claude-User", ...allowAll },
      { userAgent: "PerplexityBot", ...allowAll },
      { userAgent: "Google-Extended", ...allowAll },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

// Signed-in app surfaces. Nothing here is useful in an index and most of it
// redirects to /onboarding for a crawler anyway.
const PRIVATE_PATHS = [
  "/admin",
  "/api/",
  "/chat",
  "/community",
  "/dashboard",
  "/longevity",
  "/nutrition",
  "/settings",
  "/workout",
  "/review",
];
