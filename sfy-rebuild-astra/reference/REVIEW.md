# SFY Coach: repo governance

Read this before opening, reviewing, or merging any PR on `main`. Updated 2026-09-07.

## Ground truth

- Repo: `treesize-sketch/sfy-app`, private, owner Derek (GitHub Pro). Marcella (`marcellaccs`) is a collaborator with write access and is the sole reviewer. Her approval is the gate on every PR.
- Merge and deploy: Vercel Hobby only deploys commits authored by the Vercel owner (`treesize-sketch`). Until Vercel is on Pro with Marcella as a team member, the Builder (writing as `treesize-sketch`) clicks merge only after Marcella approves. Ruleset `protect-main` requires 1 approval.
- Live product: branch `main`, Next.js (package `sfy-coach`), Vercel at sfy-coach.vercel.app. `main` is the default branch and is protected by the `protect-main` ruleset (PR required, 1 approval, no force push, no deletion, status checks required once CI exists).
- Dead branch: `master` (Expo phone scaffold, `src/data/premiumPrograms/*.ts`). Nothing reads it. Do not edit it.
- Members see: the markdown strings in `src/lib/blockData.ts` → `BLOCK_SOURCES`. 14 keys: `push_optimal`, `push_efficient`, `pull_optimal`, `pull_efficient`, `drive_optimal`, `drive_efficient`, `balance_optimal`, `balance_efficient`, `engine_maintenance`, `engine_efficient`, `pr_spec`, `progression`, `assessment`, `retest`. There is no `engine_optimal`; docs that say 15 keys are stale.
- Derek authors in: `programs/` and `programs/v2-timed/` on `main`. Editing a `.md` changes nothing for members until the matching key is re-embedded.
- Engine/VO2 is different: the source is `src/data/engineBlock.ts` (structured data that drives the guided interval timer). `programs/engine_efficient.md` is a generated mirror, not a source. `/api/session` short-circuits Engine before reading `BLOCK_SOURCES`. `blocks/engine_block.md` is a stale copy of the old TS file; do not edit it.
- Paying members exist across blocks and tiers. Every embed is a production change to a paid product.
- Workout history lives in Firebase. A change to save/load paths, field names, or document ids is a data-loss risk.
- Build-time env vars in Vercel (`NEXT_PUBLIC_*`: `PAYWALL_MODE`, `META_PIXEL_ID`) only take effect after a redeploy. The allowlists `COMP_EMAILS`, `ADMIN_EMAILS` and `COACHING_EMAILS` are server-only (no `NEXT_PUBLIC_` prefix, never in the browser bundle). API routes read them per request, and a change takes effect on the next deploy.
- Nutrition program content: two files in `programs/` with "nutrition" in the title. Derek's layer, same Workflow A. Confirm with Claude Code whether the app reads them live or via an embed.

## Layers and who owns them

| Layer | Files | Owner | Reviewer |
|---|---|---|---|
| Method (authoring) | `programs/**/*.md` (lifting and nutrition) | Derek | Marcella |
| Method (Engine) | `src/data/engineBlock.ts` plus its generated `.md` mirror | Derek | Marcella (mirror test must pass) |
| Method (demo media) | `public/demos/**` (clips `.mp4`, captions `.vtt`), their copies under `demos/<version>/` in the Firebase Storage bucket, and the demo URL base config `src/lib/demoAssets.ts` (bump `DEMO_ASSET_VERSION` on every upload, never reuse a version folder) | Derek | Marcella |
| Method (demo lookup and transcripts) | `src/lib/exerciseVideos.ts` (the exercise name to demo clip alias lookup every renderer uses) and the demo transcript files `DEMO_TRANSCRIPTS_*.md` and `DEMO_TRANSCRIPT_CORRECTIONS_2026-09-20.md` at the repo root | Derek | Marcella |
| Copy (embed) | `src/lib/blockData.ts`, `src/data/engineBlock.ts` | Builder bot | Marcella |
| Parser | `src/lib/parseSession.ts`, `classicSegments.ts`, `sessionPlan.ts`, `programAudit*.ts` | Builder bot, by explicit ticket only | Marcella |
| UI | `src/app/**`, `src/components/**` | Builder bot, by explicit ticket only | Marcella, with phone screenshot |
| Storage | Firebase helpers in `src/lib/` | Builder bot, by explicit ticket, fixture test required | Marcella |
| Server analytics | `src/lib/metaCapi.ts`, `src/lib/metaEvents.ts`, and the Meta conversion calls in `src/app/api/**` (Stripe webhook, checkout, snapshot capture). Wins over the UI row for those calls. | Builder bot, by explicit ticket only | Marcella |
| Tests, CI, docs | `src/**/*.test.ts`, `.github/workflows/`, `REVIEW.md`, `CLAUDE.md` | Marcella + Claude Code | none required |

One PR touches one layer. A PR that crosses layers is split before review.

**A bug that reveals a *missing* constraint: spec before fix, two one-layer commits (mirrors Workflow A's `.md` → embed).**
1. **Constraint first.** Add or refine the `C-x` wording in this file (tests/docs layer) as its own commit. A *new* constraint needs Derek's ack; a reword or backlog tweak to an existing one is Marcella's call alone. (Marcella + Claude author it; the Builder commits, as with every commit.)
2. **Then the executable part.** A failing test asserting `C-x` plus the code fix ship as a separate PR in the layer the bug lives in (parser, storage, UI).

Never fold the constraint edit into the fix PR — that recombines the two layers the one-PR-one-layer rule exists to keep apart.

## Constraints (the spec the tests enforce)

Number these with Derek and keep them in plain English. Each one becomes an assertion in `src/lib/programAudit.test.ts`.

- C-time: every live session must fit its tier cap: Efficient 45 min, Optimal 60 min (Engine 55 min once it moves to markdown). Enforced by `src/lib/programTime.test.ts`, which costs every session in `BLOCK_SOURCES` with `tools-node/sfy_cost.mjs`. Sessions already over when the test landed (2026-09-18) are listed in `tools-node/time_baseline.json`, a list that can only shrink: a session not on it may not go over, and one on it may not get longer. Regenerating the baseline (`node tools-node/time_baseline.mjs`) is allowed only after a trim or a cost-model change, never to make a program PR pass; a baseline diff that adds or raises an entry is a "looser" test (check 3). The CLI `node tools-node/cost_block.mjs <file> <efficient|optimal>` refuses to run without the tier.
- C-superset: a superset is two named movements with the same set count. A one-set superset fails.
- C-lifts: no authored lift may vanish between the `.md` and what the parser emits.
- C-reps: the displayed sets/reps for a movement come from its **working-set** prescription — the first `N×M` after the exercise name — never a warm-up ramp or coaching-prose number elsewhere on the line. A bare `NRM` or `NRM/side` written as the working set is an RM rep target (`4RM/side` → 4 reps), not the fallback default of 10. `work to NRM` and `NRM TEST|MAX` already count; this extends recognition to the bare form.
- **C-cache:** Any change that alters what `/api/session` returns (parser, embed, classicSegments, Engine data) must bump the Workout session cache version in `src/app/workout/page.tsx` (`sfy_sess_vN_…`). Cache-HIT skips the network; without a bump, mid-week members keep the pre-fix session. Not a week-boundary rule.
- C-keys: `BLOCK_SOURCES` has exactly 14 keys and none is empty.
- C-history: any change to save/load must still read every existing Firebase session document. Proven by a fixture test on a real saved session.
- C-labels: day count, day order, and weekday labels do not change inside a live block.
- C-engine-mirror: `programs/engine_efficient.md` regenerates from `engineBlock.ts` with no diff.
- C-capi: every server conversion sent to Meta carries all the customer info we have for that event: hashed email and hashed uid (`external_id`) when known, hashed first and last name when known, and `fbp`, `fbc`, client IP and user agent when the member's browser supplied them. It uses the same `event_id` as the pixel copy, so Meta counts it once. Raw email, name, IP or `fbp` never appear in a log line. Enforced by `src/lib/metaEvents.test.ts`. Added 2026-10-10 after Events Manager scored the server events 0.0/10.
- C-tier: the session a member is served matches their *effective* skill tier: their assigned tier, capped by the ramp (Weeks 1–2 Foundation, Weeks 3–4 at most Intermediate, Week 5 on their own tier, counted from their first lifting session; cycle 2 does not re-ramp). A test builds every authored day, Engine included, at all three skill tiers × all three equipment tiers and asserts: (1) the Foundation day has no movement from the high-skill list; (2) the Intermediate day has no Advanced-only movement; (3) the strength and PR primaries (squat, bench, deadlift, OHP, hip thrust) are identical at every tier; (4) every swapped-in movement has a demo clip; (5) day count and day order are identical at every tier. The high-skill list lives in one place (`src/lib/skillTier.ts`) and can only grow. Acked by Derek 2026-10-13 (his plan card, Q1, plus check 2). Test lands with `skillTier.ts`; until then nothing enforces it, and every member is served the Advanced program as written. The C-tier constraint (identical days, day order and primaries at every tier) applies from Week 9. On-ramp weeks are authored separately and tested by their own rules: session cost ≤30 min, both primaries present, no high-skill movement, every movement has a demo clip.
- C-progress: the program moves only when the member finishes work. The calendar must not skip unfinished weeks, and it never advances a member's week or block. Next Up is the day after the last finished day at or after the member's current place, or Day 1 of that week if none is finished. The two bypasses are explicit: finishing a later day opened from the Workout tab (Next Up moves past it), and Home's Change (sets the place, shelves later finished days per `sessionArchive.ts`). The place is stored on the profile (`users/{uid}.programCursorWeek`, absolute week), written by Change, the cycle restart and Home when the member finishes past it; every surface that shows a block or week (Home, Workout tab, Today brief, cardio, cycle restart) reads it through `programPositionFor` in `program.ts`, never through a date. An on-ramp member's place is the shifted week (calendar week + 1, never Week 0). A profile with no cursor is seeded from that week — the shifted week for an on-ramp member, the calendar week for everyone else — and then the first week of the block that week falls in. The on-ramp new-cycle prompt stays at calendar week 22 (#263) when no stored place yet shows the retest is finished. A stored place below 23 means the retest is not finished, so the calendar does not offer a new cycle over unfinished weeks. A stored place of 23 means the retest is finished and the offer fires, and it still waits while any Week 22 day is open. In a lifting block (push, pull, drive, balance), once the week's lifting days are finished and that week's interval session is neither logged nor skipped, Next Up shows the interval session until it is logged, skipped, or a day of the next week is finished. LISS never takes Next Up (invariant 11). On-ramp Push and Pull stay walk-only; Drive still owes intervals. Enforced by `cursorWeek.test.ts`, `nextUpProgress.test.ts`, `progressWiring.test.ts` and `intervalNextUp.test.ts` (they land with the layers that follow this one). Acked by Derek 2026-10-20.
- C-keys is written against a named list of expected keys in one place, not the literal number. Adding a tier means adding to that list in the same PR that adds the keys.

## Workflow A: program update (Derek changes a program)

1. Derek edits the `.md` under `programs/` or `programs/v2-timed/` on a branch and opens a PR. Markdown only. Title names the block and tier, e.g. `program(balance_efficient): v3.0 timed rebuild`.
2. Marcella reviews: only `.md` files changed; heading shapes intact (`## WEEK`, `### Monday`, `**A. ...**`); no weekday or day-order change; exercise names are ones the parser knows (run `node tools-node/cost_block.mjs` on the file when in doubt). Merge.
3. Marcella opens an issue: `embed <key>` and assigns it to the Builder. Note which members are currently in that block (Firebase) and whether the embed should wait for a week boundary.
4. Builder embeds exactly one key into `blockData.ts`, runs `npm test`, `node tools-node/silent_drops.mjs`, key-count check, and opens a PR titled `embed(<key>): <what changed>` with the PR body template below.
5. Marcella reviews with the four checks. CI green. Marcella approves; Builder merges. Vercel deploys.
6. Marcella phone-checks the one tell named in the PR body (e.g. Drive Efficient Week 1 Monday shows Jump Lunge, hip thrust 3x20 rest 120s). Close the issue.

Rollback: `git revert` the one embed commit, push a PR, merge. One key per PR is what makes this a one-line rollback.

Engine variant: Derek edits `engineBlock.ts` on a branch, PR is that file plus the regenerated mirror, Marcella checks the mirror test passes and no other file moved. No embed step.

## Workflow C: new tier or other multi-layer feature

A new tier is a feature, not a program update. It ships as a sequence of one-layer PRs, each reviewed with the four checks, in this order:

1. Method: new `.md` files in `programs/v2-timed/` (Derek).
2. Copy and parser: new `BLOCK_SOURCES` keys, `sourceKeyFor()` mapping, Engine registry entry, expected-keys list updated in the same PR (Builder).
3. UI: tier selector (Builder, screenshot required).
4. Storage, only if saved sessions need a tier field: fixture test required (Builder).

## Workflow B: bug fix (something is wrong in the app)

1. Marcella (or a member report) opens an issue in plain language with the constraint it violates: "Balance Efficient Wk 2 Mon measured 61 min, C-time cap is 45." Include block, tier, week, day, and what was expected.
2. Marcella decides the layer. Program too long → Workflow A (Derek). Parser dropping lines, wrong superset shape, history missing, UI wrong → ticket to the Builder naming the layer.
3. Builder must reproduce before fixing: a failing test for program/parser/storage bugs, a screenshot at 390 px width for UI bugs. No repro, no fix.
4. Builder opens a PR: one layer, smallest diff, test added or made stricter, PR body template filled in.
5. after parser/embed/session-shape fixes, bump `sfy_sess_vN` (C-cache).
6. Marcella reviews with the four checks. Storage PRs also need the C-history fixture test. UI PRs also need before/after phone screenshots. CI green. Marcella approves; Builder merges.
7. Phone-check the tell. Close the issue.

## The five checks (run on every PR)

1. Layer: which one? If two layers are touched, ask to split.
2. Drift: did `blockData.ts` change without a merged `.md` change, or the reverse? Reject.
3. Tests: stricter, looser, or untouched? Stricter raises the bar (at least 3 lifts becomes exactly the authored count). Looser lowers it (a threshold drops, an assertion is deleted, a `.skip` appears): the alarm was silenced. A program or parser fix with no new or stricter test is incomplete, because no test caught the bug the first time.
4. Contract: any rename of `segments`, `sets`, `logDocId`, `originalSegments`, or a Firebase collection/field/path? Do not approve until a fixture test exists: a real saved session JSON in the repo that the current code must still read correctly.
5. Layer match: is the fix in the layer the bug lives in? Rewording prose to dodge a parser bug is a copy-layer patch for a parser problem. Acceptable as a stopgap only if the root cause is ticketed in the PR body.

Claude Code prompt that runs them: `gh pr diff <n> | claude "Run the four checks in REVIEW.md on this diff and name the layer for each file."`

## PR body template

```
Layer: method | copy | parser | UI | storage | tests/ci
Key or file: 
Issue: #
Repro: (test name or screenshot)
Tests: added | stricter | unchanged | looser (explain)
Members affected: (blocks/tiers currently in use)
Rollback: revert <this commit>
Phone tell: (block, tier, week, day, what to see)
```

## Stop conditions

- Diff touches `src/data/premiumPrograms/` → wrong branch, close.
- More than one `BLOCK_SOURCES` value changed → split.
- Weekday or day-order labels changed inside a live block → do not merge.
- `silent_drops.mjs` reports new drops → fix the markdown, do not ship. (The parser skips unrecognized lines with no error; this script lists authored lines that never reached the parsed output.)
- Key list does not match the expected list → stop.
- Any whole-map embed script was run → close the PR. (That script regenerates every key from a folder and deletes any key whose filename it cannot match. It is how 15 keys became 14.)
- A Builder merge without a Marcella approval → revert.

## Connected integrations (from Settings, 2026-09-07)

Record here what is installed and which login each writes under. Anything not on this list gets removed.

- Vercel (deploys `main`, posts preview URLs on PRs)
- Grok Builder: writes and merges as `treesize-sketch`
- Cursor cloud agent: writes as `treesize-sketch` (via the Builder)

## Backlog

- Adapter so `silent_drops.mjs` reads `BLOCK_SOURCES` dumped to a temp folder, plus a key-count assert (Builder, first task)
- `.github/workflows/ci.yml`: `npm ci`, `npm test`, key count, silent drops (Builder, second task). Then add the job as a required status check in `protect-main`.
- ~~C-time~~ done 2026-09-18 (`programTime.test.ts`). C-superset still open (Marcella + Claude Code)
- Firebase session schema doc and one fixture test (Marcella + Claude Code)
- Timed rebuilds of Balance, Push, Pull, Engine to match Drive v3.0 (Derek)
- Single server-side admin/comp email list; drop the `NEXT_PUBLIC_` copies (Builder, later)
- Confirm where Gemini and Firebase Admin credentials live (Claude Code, first checkout)
- Engine mirror test: regenerate `programs/engine_efficient.md` from `engineBlock.ts`, fail on diff (Builder)
- Parser root cause (specced by C-reps): `setsReps` in `parseSession.ts` mis-reads the working prescription two ways. (1) It picks the *largest* N×M on a line, so a warm-up / coaching-prose "4×4" beat the authored 2×6 on four Engine (Push Press) lines — prose was reworded as a stopgap; do not reword again. (2) A bare `NRM` / `NRM/side` that IS the working set matches neither `work to NRM` nor `NRM TEST|MAX`, so it falls through to the default 3×10 — Balance Optimal Suitcase DL rendered ×10 (reported 2026-09-11). Fix: take the first N×M after the name (ignore warm-up clauses), and treat a bare `NRM`/`NRM/side` working set as an RM target. Test cases: the Engine Push Press line and the Balance Optimal Suitcase DL RM line (Builder)
- Week 13 trap: `engine_efficient.md` has no `# WEEK 13` header, so `sliceWeek(text, 13)` returns all twelve days. Unreachable today; live the day Engine moves to the markdown path (Builder)
- Delete or mark generated: `blocks/engine_block.md` (Builder)
- Multi-match scan: re-run the N×M scan over all keys after any block rewrite (Builder, part of CI later)
- Vercel Pro so Marcella's merges deploy and the commercial-use terms question closes (decision, Marcella + Derek)
- Derek's authoring setup: local clone of `main` on his machine with Claude Code, `cost_block.mjs` runnable, branch → edit → push → PR. Replaces the tarball-staging method.
