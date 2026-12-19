// DEPRECATED 2026-08-14 — superseded by QuantityProof.
//
// The audit's D3.1 fix offers two honest signals, not one: a live early-access
// counter OR a founder-anchored figure ("20 years, 1,000+ one-on-one clients
// coached"). At four signups the counter branch is the weaker of the two, so
// QuantityProof handles both and renders nothing until either number is real.
//
// Kept only as a re-export so any stray import still compiles. Nothing in the
// app imports it. Safe to delete — I can't delete files on your disk from here.

export { default } from "@/components/QuantityProof";
