#!/usr/bin/env node
// Read-only client for GET /api/internal/funnel-report.
//
// FUNNEL_REPORT_SECRET=... node scripts/funnel-report.mjs \
//   --base https://sfy-coach.vercel.app --from 2026-10-01 --to 2026-10-07

const args = process.argv.slice(2);

function flag(name) {
  const index = args.indexOf(name);
  if (index < 0) return "";
  return args[index + 1] ?? "";
}

const base = (flag("--base") || process.env.FUNNEL_REPORT_BASE || "").replace(/\/$/, "");
const from = flag("--from");
const to = flag("--to");
const secret = process.env.FUNNEL_REPORT_SECRET || "";

if (!base || !from || !to) {
  process.stderr.write(
    "usage: FUNNEL_REPORT_SECRET=... node scripts/funnel-report.mjs --base URL --from YYYY-MM-DD --to YYYY-MM-DD\n"
  );
  process.exit(1);
}
if (!secret) {
  process.stderr.write("FUNNEL_REPORT_SECRET is not set\n");
  process.exit(1);
}

const url = `${base}/api/internal/funnel-report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
const res = await fetch(url, {
  headers: { authorization: `Bearer ${secret}`, accept: "application/json" },
});
const text = await res.text();
process.stdout.write(text.endsWith("\n") ? text : `${text}\n`);
if (!res.ok) process.exit(1);
