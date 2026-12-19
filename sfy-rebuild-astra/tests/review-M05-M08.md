# M05, M06 and M08 review

Compared with reference snapshot 6fcf0b1, FEATURES F1.01–05, F1.10–11, F7.01–02, LESSONS 3–10, 15, 24, 25b and 36, and INVARIANTS 1–7, 18, 23–25 and 28. M07 is parked separately in 2de3255.

- M05 selection and label tests cover all six standard tracks, saved on-ramp precedence and Week 13 direct lookup. Remaining consumer checks are in M05-coverage.md. Next Up and the map belong to M13.
- M06 retains the seven approved mobility rows and adds guided instructions. All 12 Engine sessions build with equal paired sets. Review note for M27: src/lib/engineSession.ts lines 135–150 inherits the reference treatment of hold-plus-rep core work. The check-only label shows abductions and the numeric target carries hold seconds. See src/data/engineBlock.ts lines 615, 1065, 1421 and 1760. Verify the screen presents both and never treats seconds as reps.
- M08 served all 171 authored days without a provider. The reference fallback accepted any nonempty exercise array. A partial transcription could therefore lose a row that the parser also missed. src/server/session.ts lines 38–73 now reject omitted priced lines. tests/providerFailure.test.ts checks rejection and recovery. Ambiguous transcripts fail closed with the day list and a coach message instead of guessing.
- src/server/rateLimit.ts line 5 retains per-process limits. Deployment requires trusted forwarding headers and a shared limiter before treating this as a global quota. Only loopback SDK tests ran. Provider-wide coverage belongs to M55.

No change to published training files or persisted schemas. M07 still needs stopwatch evidence and resolution of the three additional Drive Optimal overruns. No timing sign-off.
