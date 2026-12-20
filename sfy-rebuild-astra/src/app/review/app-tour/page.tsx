import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { localReview } from "@/server/environment";
import AppNav from "@/components/AppNav";
import AppTourReview from "./Review";

// Noindex review surface for the app tour. It runs the real AppTour over a
// stand-in Today screen with no sign-in, so a Vercel preview can be
// screenshotted at phone width. The tab bar is the real AppNav from the layout.
// Production never serves it.

export const metadata: Metadata = {
  title: "App tour review",
  robots: { index: false, follow: false },
};

export default function AppTourReviewPage() {
  if (!localReview()) notFound();
  return <><AppTourReview /><AppNav/></>;
}
