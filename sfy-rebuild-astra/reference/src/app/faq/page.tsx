import type { Metadata } from "next";
import FaqGroups from "@/components/FaqGroups";
import { FAQ_GROUPS } from "@/data/faq";

// /faq. Public trust FAQ. Four accordion groups from the Marcella-locked
// draft (Getting started / The training / Money / Derek and the method).
// Fully static: no useAuth, no useSearchParams. The accordion is native
// <details>; OpenHashDetails only expands a hash target after load.
export const metadata: Metadata = {
  title: "SFY Coach FAQ, getting started, training, trial, and the method",
  description:
    "Straight answers: who this is for, what a Youthspan score is, how much time it takes, how the 7-day trial works, and who wrote the program.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "SFY Coach FAQ, the questions people ask before they start",
    description:
      "Getting started, the training, the trial, and who wrote the 22-week program. Straight answers.",
    url: "/faq",
  },
  twitter: {
    title: "SFY Coach FAQ",
    description:
      "Getting started, the training, the trial, and who wrote the program.",
  },
};

export default function FaqPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold mb-8">Common questions</h1>

      <FaqGroups groups={FAQ_GROUPS} collapseAfterFirst />

      <section className="card mt-6 text-left">
        <h2 className="font-bold mb-3">Something else?</h2>
        <p className="text-sm opacity-75" style={{ lineHeight: 1.6 }}>
          Email Derek. He answers every one.{" "}
          <a
            href="mailto:derek@rootforcept.com"
            className="underline decoration-dotted underline-offset-4"
          >
            derek@rootforcept.com
          </a>
        </p>
      </section>
    </div>
  );
}
