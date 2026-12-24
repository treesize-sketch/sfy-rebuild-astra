# Snapshot links and Week 1

The approved handoff lifetime is seven days from creation. Server lookup, plan email capture, onboarding and the Longevity backup use the same cutoff. The age band and estimated birth year can seed a visit. An explicit guest age wins and the automatic prefill stays out of saved guest answers. There is no account or workout migration.

The browser uses a dated backup only on a Snapshot arrival without a token. An invalid, undated or expired token cannot silently substitute another local score. Expiry controls reads. It does not delete historical documents. A failed token write leaves the quiz accessible.

- tests/handoffExpiry.test.ts exercises the millisecond boundary, future timestamps, zero scores and malformed data.
- integration/memberShell.mjs exercises a fresh lookup without browser data, the equipment question, going back after a save, the actual Week 1 link and the score on the reveal. It checks the emulator document fields, the two public fields and an expired link alongside a fresh unrelated backup.
- The restored source checks target the Admin write and current question markup. The old result wording from snapshotCapturePlanPath runs on legacySnapshotGapCopy. The route test checks the full fixed target and measured reading in the rendered email under the M49 decision.
- Snapshot results remain available without an address. A saved lead and a delivered email are separate outcomes. The local simulation accepts only synthetic recipients for mail and list requests. The server sends a matching Lead event ID to the local recorder after a save. Browser Pixel and full server matching remain M54 work. No live delivery was attempted.
