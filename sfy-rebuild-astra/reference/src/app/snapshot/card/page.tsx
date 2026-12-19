import type { Metadata } from "next";
import Link from "next/link";

// /snapshot/card — the shareable youthspan score card (audit's bigger bet #14,
// rolling up D1.5 and D3.1).
//
// The youthspan score was the sharpest after-state visual on the site and it only
// ever existed inside a static mockup. This is the real one: after the free
// Snapshot, a person gets a link to their own score that renders as a proper OG
// card wherever they paste it, and anyone who follows it lands on the test.
//
// The score arrives in the query string because there is no account at this point
// in the funnel — nothing is stored, the page is a rendering of whatever is in the
// link, and the person chooses whether to share it.

type SearchParams = Promise<{ score?: string; age?: string; label?: string }>;

function clean(v: string | undefined, max = 60) {
  return (v ?? "").slice(0, max);
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const score = clean(sp.score, 4);
  const age = clean(sp.age, 3);
  const label = clean(sp.label);

  const q = new URLSearchParams();
  if (score) q.set("score", score);
  if (age) q.set("age", age);
  if (label) q.set("label", label);
  const image = `/api/og${q.toString() ? `?${q.toString()}` : ""}`;

  const title = score
    ? `My Youthspan score is ${score}${age ? `. I'm ${age}` : ""}`
    : "The Youthspan Snapshot";
  const description =
    "Five tests. Balance, floor sit-to-stand, dead hang, chair stand, reaction time. They tell you how old your body is performing. Free, no account, about five minutes.";

  return {
    title,
    description,
    robots: { index: false, follow: true },
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function ScoreCardPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const score = clean(sp.score, 4);
  const age = clean(sp.age, 3);
  const label = clean(sp.label);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full max-w-md card">
        <div className="text-xs uppercase tracking-widest opacity-50 mb-2">
          {score ? "Youthspan score" : "The Youthspan Snapshot"}
        </div>

        {score ? (
          <>
            <div className="text-7xl font-extrabold leading-none" style={{ color: "var(--sfy-lime)" }}>
              {score}
            </div>
            {age && <div className="text-sm opacity-60 mt-2">Actual age {age}</div>}
            {label && <div className="text-lg font-bold mt-2">{label}</div>}
          </>
        ) : (
          <p className="text-sm opacity-75" style={{ lineHeight: 1.6 }}>
            Five tests tell you how old your body is performing, against how old you are.
          </p>
        )}

        <p className="text-sm opacity-70 mt-6" style={{ lineHeight: 1.6 }}>
          Balance, floor sit-to-stand, dead hang, 5x chair stand, reaction time. Free, no
          account, about five minutes, and you take the same five again at Week 22 to see what
          moved.
        </p>

        <Link href="/snapshot" className="btn-gold w-full inline-block mt-6 py-3">
          Get your own score →
        </Link>
      </div>
    </div>
  );
}
