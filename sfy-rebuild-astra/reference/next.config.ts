import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  output: "standalone",
  // Default Next.js 308s /faq/ → /faq. Marcella's tell is both URLs return 200,
  // so skip that redirect and serve the slashless page for any trailing slash.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [
      { source: "/faqs", destination: "/faq", permanent: true },
      { source: "/faqs/", destination: "/faq", permanent: true },
    ];
  },
  async rewrites() {
    return [
      // public/week1/index.html is a static file. Next does not serve a public
      // directory index, so /week1 and /week1/ both map to that file. These sit
      // ahead of the trailing-slash rewrite so /week1/ is not stripped to a
      // path with no page.
      { source: "/week1", destination: "/week1/index.html" },
      { source: "/week1/", destination: "/week1/index.html" },
      { source: "/:path+/", destination: "/:path+" },
    ];
  },
};

// Wraps the build so Sentry can instrument routes. Source-map upload is left
// OFF (no auth token needed) — errors are still captured; stack traces are just
// minified. To get readable stack traces later, set SENTRY_AUTH_TOKEN + org/project
// and remove `sourcemaps.disable`.
export default withSentryConfig(nextConfig, {
  silent: true,
  sourcemaps: { disable: true },
});
