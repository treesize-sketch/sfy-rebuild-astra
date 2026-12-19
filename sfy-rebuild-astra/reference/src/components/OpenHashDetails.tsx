"use client";

import { useEffect } from "react";

// Opens the <details> (or the group that contains it) matching the URL hash
// so /faq#money and /faq#software-vs-human land on a visible answer. Copy
// itself is server-rendered. This only toggles open.
export default function OpenHashDetails() {
  useEffect(() => {
    const open = () => {
      const id = window.location.hash.replace(/^#/, "");
      if (!id) return;
      const el = document.getElementById(id);
      if (!el) return;
      // "More questions" wraps later groups in a closed <details>. Open every
      // ancestor so a hash still lands on a visible answer.
      let node: HTMLElement | null = el;
      while (node) {
        if (node instanceof HTMLDetailsElement) node.open = true;
        node = node.parentElement;
      }
      el.querySelectorAll("details").forEach((child) => {
        child.open = true;
      });
      el.scrollIntoView({ block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
