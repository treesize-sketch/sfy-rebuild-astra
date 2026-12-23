import type { Metadata } from "next";
import ComparisonPage from "@/components/ComparisonPage";
import { getComparison } from "@/data/comparisons";

const c = getComparison("diy")!;

export const metadata: Metadata = {
  title: c.metaTitle,
  description: c.metaDescription,
  alternates: { canonical: "/vs/diy" },
  openGraph: { title: c.metaTitle, description: c.metaDescription, url: "/vs/diy" },
  // D5.1, 2026-08-14: without this the root twitter card was reused verbatim.
  twitter: { title: c.metaTitle, description: c.metaDescription },
};

export default function Page() {
  return <ComparisonPage c={c} />;
}
