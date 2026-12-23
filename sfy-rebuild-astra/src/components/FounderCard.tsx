"use client";

// FounderCard — the named, faced, linkable coach.
//
// From the site audit (D3.3, scored 1/6): the only founder signal anywhere was
// the meta description's "built by a plant-based trainer with 20 years of
// coaching" — an anonymous claim with no name, photo or link, on a pre-launch
// site where the founder is nearly the whole trust spine. This block is that
// claim with a person attached.
//
// The photo degrades to initials rather than a broken image if FOUNDER.photo is
// ever cleared — see the note there for why onError alone isn't enough.

import { useState } from "react";
import { FOUNDER } from "@/lib/site";

// Default bio is the About-page copy. Home passes HOME_FOUNDER_BIO so this
// PR does not rewrite /about.
const DEFAULT_PARAS = [
  "I've been coaching for twenty years, all of it plant-based. For most of that time the people who wanted real programming had two options: pay a trainer $300–600 a month, or download an app that hands you a template and a chat box.",
  "So I wrote my whole system down. It's 22 weeks, and it uses a rotating emphasis periodization — it rotates what you're trying to progress each training phase, but the targets are the capacities we lose fastest as we age: strength, muscle mass, muscle power, cardiovascular endurance, and balance. Every workout in here is one I wrote, and every demo video is me.",
  "What the app does is hand you the right day at the right time, and change it when you tell it you slept badly, your shoulder is cranky, or you've only got half an hour. That's it.",
];

export default function FounderCard({
  heading = "Who's behind this",
  paragraphs = DEFAULT_PARAS,
  credential = FOUNDER.credential,
  showName = true,
  showLinks = true,
  headingClassName = "text-sm uppercase tracking-widest opacity-50 mb-4",
  layout = "row",
}: {
  heading?: string;
  paragraphs?: string[];
  credential?: string;
  showName?: boolean;
  showLinks?: boolean;
  headingClassName?: string;
  /** Home polish: photo centered, then bio, then a gap, then credentials. */
  layout?: "row" | "stack";
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = Boolean(FOUNDER.photo) && !photoFailed;
  const initials = FOUNDER.name
    .split(" ")
    .map((w) => w[0])
    .join("");
  const stacked = layout === "stack";

  const photo = !showPhoto ? (
    <div
      className="flex items-center justify-center font-bold text-xl"
      style={{
        width: 120,
        height: 120,
        borderRadius: 16,
        background: "rgba(167,244,50,0.14)",
        color: "var(--sfy-lime)",
      }}
      aria-hidden="true"
    >
      {initials}
    </div>
  ) : (
    /* 120px square. Variants are pre-cropped from founder.jpg; FOUNDER.photoSrcSet
       is null if the photo is ever swapped without regenerating them, and
       the plain src still works on its own. */
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={FOUNDER.photo as string}
      {...(FOUNDER.photoSrcSet
        ? { srcSet: FOUNDER.photoSrcSet, sizes: "120px" }
        : {})}
      alt={`${FOUNDER.name}, founder and coach`}
      width={120}
      height={120}
      style={{
        width: 120,
        height: 120,
        objectFit: "cover",
        objectPosition: "center",
        borderRadius: 16,
      }}
      onError={() => setPhotoFailed(true)}
    />
  );

  const body = (
    <div className={stacked ? "w-full" : undefined}>
      {showName ? <p className="font-bold text-lg leading-tight">{FOUNDER.name}</p> : null}
      {!stacked ? <p className="text-sm opacity-60 mb-3">{credential}</p> : null}

      {paragraphs.map((p, i) => (
        <p
          key={p}
          className={`text-sm opacity-80${i < paragraphs.length - 1 ? " mb-3" : ""}`}
          style={{ lineHeight: 1.6 }}
        >
          {p}
        </p>
      ))}

      {stacked ? (
        <p className="text-sm opacity-60 mt-6">{credential}</p>
      ) : null}

      {showLinks && FOUNDER.links.length > 0 && (
        <div className="flex gap-4 mt-3">
          {FOUNDER.links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline opacity-70 hover:opacity-100"
            >
              {l.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <section className="card text-left w-full max-w-2xl">
      {heading ? <h2 className={headingClassName}>{heading}</h2> : null}
      {stacked ? (
        <div className="flex flex-col items-center gap-5">
          <div className="shrink-0">{photo}</div>
          <div className="w-full text-left">{body}</div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="shrink-0">{photo}</div>
          {body}
        </div>
      )}
    </section>
  );
}
