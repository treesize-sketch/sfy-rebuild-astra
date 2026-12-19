import type { Metadata } from "next";
import Link from "next/link";
import FounderCard from "@/components/FounderCard";
import { CATEGORY_LINE } from "@/lib/site";

// /about — audit D2.4 and D5.3: this route was a genuine 404, which stranded
// visitors and removed one of only two indexable depth surfaces the site had.
// It folds in the founder block (D3.3) rather than duplicating it.
// D5.1 (2/3), 2026-08-14: titles were already per-page, but "the homepage and
// About share very similar meta descriptions and the Twitter card
// title/description is reused verbatim across all three pages." The description
// below is the audit's own suggested wording — it leads on the person and the
// clients, which is what /about is actually about, where the homepage meta leads
// on the program. Every page now sets its own twitter block.
export const metadata: Metadata = {
  title: "About SFY Coach — Derek Tresize, plant-based trainer",
  description:
    "Meet Derek Tresize — 20 years coaching plant-based, mostly clients in their 50s–70s — and the 22-week SFY method: five Youthspan tests, four sessions a week, retested at Week 22.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About SFY Coach — Derek Tresize, plant-based trainer",
    description:
      "Who built SFY Coach and why, and who the program is — and isn't — for.",
    url: "/about",
  },
  twitter: {
    title: "About SFY Coach — Derek Tresize, plant-based trainer",
    description:
      "20 years coaching plant-based, mostly clients in their 50s–70s. This is the method written into an app.",
  },
};

export default function AboutPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold mb-4">About SFY Coach</h1>
      <p className="opacity-80 mb-8" style={{ lineHeight: 1.6 }}>
        {CATEGORY_LINE}
      </p>

      <FounderCard heading="The coach" />

      <section className="card mt-6 text-left">
        <h2 className="font-bold mb-3">What the program actually is</h2>
        <p className="text-sm opacity-80 mb-3" style={{ lineHeight: 1.6 }}>
          Five tests — single-leg balance, floor sit-to-stand, dead hang, 5x chair stand and
          reaction time — give you a Youthspan score: how old your body is performing, against how
          old you are. Then a 22-week periodized program, four sessions a week at 50–55 minutes.
          It uses a rotating emphasis periodization, which means it rotates what you&apos;re trying
          to progress each training phase, and the targets are the capacities we lose fastest as we
          age: strength, muscle mass, muscle power, cardiovascular endurance, and balance.
        </p>
        <p className="text-sm opacity-80 mb-3" style={{ lineHeight: 1.6 }}>
          Week 22 you take the same five tests again. That number moving is the whole point.
        </p>
        <p className="text-sm opacity-80" style={{ lineHeight: 1.6 }}>
          Nutrition runs alongside it, plant-first: the Daily Five, a short daily checklist built
          around a big salad and a serving of beans. No gram targets, no weighing, no logging every
          bite.
        </p>
      </section>

      <section className="card mt-6 text-left">
        <h2 className="font-bold mb-3">Who it&apos;s for — and who it isn&apos;t</h2>
        <p className="text-sm opacity-80 mb-3" style={{ lineHeight: 1.6 }}>
          Adults who want to stay strong and capable for decades, and who also
          want to look like someone who trains. Both are good reasons to be here. Plant-based or
          plant-curious. Training around an old injury is expected, not a problem.
        </p>
        <p className="text-sm opacity-70" style={{ lineHeight: 1.6 }}>
          Not for you if you want a shredded-in-six-weeks physique plan, a macro calculator, or a
          program that doesn&apos;t ask you to lift four days a week. It&apos;s also not rehab — if
          something is injured, see someone who can put hands on it first.
        </p>
      </section>

      <div className="flex flex-wrap gap-4 mt-8">
        <Link href="/snapshot" className="btn-gold px-6 py-3">
          Take the Youthspan Snapshot →
        </Link>
        <Link href="/pricing" className="btn-ghost px-6 py-3">
          See pricing
        </Link>
      </div>
    </div>
  );
}
