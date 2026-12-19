import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth-context";
import AppNav from "@/components/AppNav";
import MarketingNav from "@/components/MarketingNav";
import MarketingFooter from "@/components/MarketingFooter";
import AccessGate from "@/components/AccessGate";
import FeedbackButton from "@/components/FeedbackButton";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL, SITE_NAME, FOUNDER, PRICING, HOME_TITLE, HOME_DESCRIPTION } from "@/lib/site";
import "./globals.css";

// Site audit 2026-08-13:
//   D5.1 (1/3) — every page shared one title and one descripti
import MetaPixel from "@/components/MetaPixel";
import FunnelLanding from "@/components/FunnelLanding";
//   on, and the title// e
//     ("Stronger. Faster. Younger.") carried no category words at all. This is now
//     the homepage default; /pricing, /about and the /vs pages set their own.
//   D5.5 (1/3) — no Open Graph, no Twitter card, no structured data, so a shared
//     link rendered as a bare URL and AI assistants had nothing to read.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: HOME_TITLE,
    template: "%s",
  },
  description: HOME_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: SITE_URL,
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [{ url: "/api/og", width: 1200, height: 630, alt: "SFY Coach Youthspan score" }],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: ["/api/og"],
  },
  appleWebApp: { title: "SFY Coach" },
  // Google Search Console ownership (URL-prefix property for sfy-coach.vercel.app,
  // marcellam.torres@gmail.com, SEO task 3, Nov 2026). Keep it: removing the tag
  // un-verifies the property.
  verification: { google: "X9RTDrYR5qSvETu74YU8XlgqIYrZFTOt-4Ga0VQIJNE" },
};

// Organization + Product JSON-LD (audit D5.5). This is what lets an assistant
// answer "what is SFY Coach" and "how much does it cost" without guessing.
const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: HOME_DESCRIPTION,
  founder: {
    "@type": "Person",
    name: FOUNDER.name,
    jobTitle: "Founder and coach",
    description: FOUNDER.credential,
    ...(FOUNDER.links.length > 0 ? { sameAs: FOUNDER.links.map((l) => l.href) } : {}),
  },
  ...(FOUNDER.links.length > 0 ? { sameAs: FOUNDER.links.map((l) => l.href) } : {}),
};

const PRODUCT_LD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "SFY Coach",
  description: HOME_DESCRIPTION,
  brand: { "@type": "Brand", name: SITE_NAME },
  url: `${SITE_URL}/pricing`,
  offers: [
    {
      "@type": "Offer",
      name: "Monthly",
      price: String(PRICING.monthly),
      priceCurrency: PRICING.currency,
      url: `${SITE_URL}/pricing`,
      availability: "https://schema.org/InStock",
    },
    {
      "@type": "Offer",
      name: "Annual",
      price: String(PRICING.annual),
      priceCurrency: PRICING.currency,
      url: `${SITE_URL}/pricing`,
      availability: "https://schema.org/InStock",
    },
    {
      "@type": "Offer",
      name: "22-Week Program Pass",
      price: String(PRICING.pass),
      priceCurrency: PRICING.currency,
      url: `${SITE_URL}/pricing`,
      availability: "https://schema.org/InStock",
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_LD) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(PRODUCT_LD) }}
        />
        <AuthProvider>
          <MarketingNav />
          <MetaPixel />
          <FunnelLanding />
          <AppNav />
          <main>
            <AccessGate>{children}</AccessGate>
          </main>
          {/* Audit 2026-08-14, D5.3: the /vs pages were in the sitemap with no
              internal link anywhere on the site pointing at them. */}
          <MarketingFooter />
          <FeedbackButton />
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
