import type { Metadata } from "next";
import ComparisonPage from "@/components/ComparisonPage";
import { getComparison } from "@/data/comparisons";

const c = getComparison("sarvita")!;

export const metadata: Metadata = {
  title: c.metaTitle,
  description: c.metaDescription,
  alternates: { canonical: "/vs/sarvita" },
  openGraph: { title: c.metaTitle, description: c.metaDescription, url: "/vs/sarvita" },
  twitter: { title: c.metaTitle, description: c.metaDescription },
};

export default function Page() {
  return <ComparisonPage c={c} />;
}
