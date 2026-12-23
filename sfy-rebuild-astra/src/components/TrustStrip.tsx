// TrustStrip — locked credentials line (Marcella 2026-09-19).
// Verify: ACE / USREPS / WNBF. More of Derek's work: VMF testimonials + RF Google reviews.

import {
  HOME_CREDENTIALS_MORE,
  HOME_CREDENTIALS_MORE_LEAD,
  HOME_CREDENTIALS_VERIFY,
  HOME_CREDENTIALS_VERIFY_LEAD,
} from "@/lib/homeCopy";

function LinkedList({
  items,
}: {
  items: readonly { label: string; href: string }[];
}) {
  return (
    <>
      {items.map((c, i) => (
        <span key={c.href}>
          {i > 0 ? <span className="opacity-40"> · </span> : null}
          <a
            href={c.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-dotted underline-offset-4 opacity-80 hover:opacity-100"
            style={{ color: "var(--sfy-lime)" }}
          >
            {c.label}
          </a>
        </span>
      ))}
    </>
  );
}

export default function TrustStrip() {
  return (
    <section className="w-full text-left">
      <p className="text-sm" style={{ lineHeight: 1.6 }}>
        {HOME_CREDENTIALS_VERIFY_LEAD}{" "}
        <LinkedList items={HOME_CREDENTIALS_VERIFY} />
        . {HOME_CREDENTIALS_MORE_LEAD}{" "}
        <LinkedList items={HOME_CREDENTIALS_MORE} />
        .
      </p>
    </section>
  );
}
