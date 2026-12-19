# LESSONS.md: what went wrong before, and the rule each failure left

Every item is a real failure from the live app's history, with the rule it produced. In `PLAN.md`, map each item to a test or to a written rule. "Inv N" = `reference/CLAUDE.md` invariant N; "C-x" = `reference/REVIEW.md` constraint. Items marked *(ops)* came from Derek's project notes, not from the repo.

## Program content and the parser

1. **The live program is `blockData.ts`, not the `.md` files.** Members see the markdown strings embedded in `BLOCK_SOURCES`. Editing a `.md` in `programs/` changes nothing until that key is re-embedded, and the `.md` copies have drifted. *Rule:* one source of truth for program text, plus a test that fails when the two disagree. Removing the manual embed step entirely is a good rebuild goal. (REVIEW "Ground truth", Inv 1)
2. **A "rebuild everything" embed script deleted keys.** It regenerated the whole map from a folder and silently skipped any file whose name it couldn't match; that is how 15 keys became 14. *Rule:* never regenerate the whole map; a key-list assertion runs in CI. (Inv 1, REVIEW stop conditions)
3. **The parser silently dropped lifts, four separate ways**: a shared-prescription pair, "·" vs "+" separators, an em dash inside a note, and a bold holding only the slot letter. Every one was found by a member mid-workout. *Rule:* an audit test derives every movement straight from the markdown, **without using the parser's own helpers**, and fails if one never becomes a loggable row. When it fails, the parser is wrong; never add an exception. (Inv 19, `programAudit.test.ts`, `tools-node/silent_drops.mjs`)
4. **The parser took the largest `N×M` on a line**, so a warm-up "4×4" beat the authored 2×6. A bare `5RM` fell through to the default 3×10. *Rule:* the first `N×M` after the name wins; a bare `NRM` is a rep target. (C-reps)
5. **`/no PR/i` matched inside "NO PRess"** and untracked a lift; an older regex tracked about 50 lifts Derek had marked "not PR tracked". *Rule:* use word boundaries, and keep PR flag and role separate. (Inv 16)
6. **Splitting on every "—" cut Derek's notes in half.** *Rule:* separators are found paren-aware at top level only (`sepPositions` / `cutAt`), never with `String.split`. (CLAUDE gotchas)
7. **`N×max` and `N×AMRAP` were not seen as prescriptions**, so the movement inherited its partner's sets. (CLAUDE gotchas)
8. **Any parser change must be diffed across all 112 authored days** before shipping; one bug survived because the next week happened to be written differently. (CLAUDE gotchas)
9. **Week 13 has no programming and no `# WEEK 13` header** in the Engine file, so a week lookup there falls back to the whole file. *Rule:* week 13 resolves to the Engine tail and is tested. (`program.ts`, REVIEW backlog)

## Sessions, progress and saved data

10. **A content fix couldn't reach a day the member had already opened**, because opening saved a snapshot and the loader trusted it wholesale. *Rule:* rebuild unadjusted days from the authored structure and carry logged sets across by name. (Inv 20)
11. **One logged set retired the whole day**, so a member who split a session across two sittings was sent to the next workout. Splitting a session is the first thing Spotter suggests when time is short. *Rule:* "started" and "finished" are different questions; `finishedAt` decides. (Inv 23)
12. **"Undo" re-ran the adjustment** and fabricated a session, losing the original. *Rule:* snapshot `originalSegments` on the first adjustment; reset restores it. (Inv 6)
13. **Full-session regeneration by the model was fragile in live testing.** *Rule:* the model returns a list of changes; code applies and validates them. (Inv 6)
14. **Browsing the swap menu was recorded as refusing a movement**, so a member could never get back to the original. (Inv 17)
15. **A rest of 0 flashed a timer and rang the bell** on 223 core rows; members read it as a broken app. *Rule:* 0 means no timer; rest is data, defaulting to Derek's 45 s for core. (Inv 24)
16. **Prefilling last week's weight would have logged numbers the member never lifted**, and they would have fed PRs. *Rule:* placeholder only. (Inv 22)
17. **Changes to the session shape didn't reach members mid-week** because the Workout tab cache hit first. *Rule:* bump `sfy_sess_vN` with any change to what `/api/session` returns. (C-cache)
18. **`ALREADY_OK` contained a bare `row`**, which silently exempted Barbell Row from home swaps. Substitution regexes must also match plural names ("Pull-Ups"). (Inv 8)
19. **Some state lives only on the phone** (ladder rungs, cardio log, meals). It does not follow a member to a new device. *Rule:* don't lose it in the rebuild; any move to Firestore is a separate milestone with an import step. (`DATA_MODEL.md`)
20. **New Firestore collections need console rules**, and the rules are not in the repo, so a new path can work in testing and fail for members. (CLAUDE gotchas)

## Scoring and health claims

21. **Norms fall with age**, so crossing an age band can raise a percentile with no change in performance. *Rule:* rebase the old value into the current band first, always. (Inv 13)
22. **Supplied bike and rower VO2 formulas were wrong**: the rower one returned about 1200 ml/kg/min on a real row. *Rule:* only the 12-minute run; refuse other machines. (Inv 14)
23. **Resting-heart-rate VO2 is invalid on beta blockers**, which are common in this audience. *Rule:* display only, never a celebration. (Inv 14)

## Skill tiers (open, not a regression to fix silently)

24. **Skill tier is recorded but never served.** Every member gets the Advanced program as written: 36 tier combinations collapse into 6 sessions. The spec is C-tier in `REVIEW.md`. *Rule for the rebuild:* match live behaviour and keep C-tier as a planned milestone. Don't half-implement it. (Inv 5)

## Known open problems after the snapshot (Nov 2026, from the SFY App project notes)

The snapshot is from Nov 3. These were found later and are not fixed in `reference/`. Don't copy them into the rebuild; each needs a test.

25a. **Spotter Adjust refuses to swap back to an authored movement after a home-equipment swap.** The refusal list blocks the original and every variant of it. This is the same class of bug as item 14 and breaks invariant 10's "the way back is always offered". (*ops*, Nov 5)
25b. **The session cost model undercounts.** After correction, 9 Drive and Pull sessions run over the 45-minute Efficient cap (Push Efficient still fits; its longest is 43.3 min). Marcella was timing a real session with a stopwatch before anyone cuts sets. Treat `tools-node/sfy_cost.mjs` constants as provisional. (*ops*, Nov 5)
25c. **Home progression for hip thrust (decided by Derek Nov 5, not yet built):** home with equipment gets DB Hip Thrust; bodyweight-only progresses Glute Bridge → BW Hip Thrust → Single-Leg Hip Thrust. (*ops*)

## Copy and voice

25. **Leading with AI cost trust and conversions** with this audience. *Rule:* the word never appears to users. (Inv 7)
26. **Campaigns promised a price lock while the paywall ran in `signup` mode**, where nothing locks. *Rule:* copy follows `NEXT_PUBLIC_PAYWALL_MODE`, which is build-time. (Inv 10)
27. **Docs quoted stale prices** ($29/$249 and a 3-day trial in older notes; the code now has different prices and 7 days). The old split of `stripe.ts` 3 days against `access.ts` 7 days is resolved. *Rule:* prices and trial days come only from `stripe.ts`. (*ops*)
28. **First-time users were uncomfortable being asked questions with no introduction.** *Rule:* onboarding opens with an orientation card, and every question shows why it is asked. (CLAUDE gotchas)

## Repo, deploy and environment

29. **Merging to `main` publishes to production within minutes.** The old habit was `vercel --prod` from Derek's machine, and that surprised people. Vercel Hobby also deploys only commits authored by the owner account. (*ops*, `docs/deploy-notes.md`)
30. **Vercel preview deploys are not a sandbox**: Stripe and Firebase env vars are scoped to Production and Preview, so a preview touches live data. *Rule for the rebuild:* every environment you touch uses test projects only. (*ops*)
31. **Google sign-in fails on preview domains** (`auth/unauthorized-domain`), because Firebase authorized domains don't accept wildcards. Email and password still works there. Test authenticated screens on `localhost`. (*ops*)
32. **CRLF line-ending churn** made 3,788-line "changes" with no real content, hiding real edits. The live repo still has no `.gitattributes`. *Rule:* add `* text=auto eol=lf` on day one. (*ops*)
33. **The live repo's default branch was once `master`**, an unrelated old Expo app, which made opening a PR against the wrong base easy. Keep one branch of record. (REVIEW, *ops*)
34. **One PR should touch one layer** (method, copy, parser, UI, storage, tests). Mixed PRs hid regressions. A fix with no new or stricter test is incomplete. A test made looser is an alarm silenced. (REVIEW "five checks")
35. **The Linux sandbox could not run `next build`** (out of memory). If yours can't either, say so in `PROGRESS.md`; never mark a milestone done without a build. (CLAUDE "Backup & git")
36. **Gemini calls with the full knowledge base time out** on Vercel's 10 s default. *Rule:* `maxDuration = 60` on big-prompt routes, plus retries and a fallback. (Inv 4)
