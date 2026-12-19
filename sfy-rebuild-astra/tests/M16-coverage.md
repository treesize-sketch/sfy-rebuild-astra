# Local demo verification

The runtime uses logical workout paths with an allowlisted loopback bucket. The original resolver in src/lib/demoAssets.ts stays byte-identical for historical URL tests. ESLint blocks application imports. Only test clips belong in the local bucket.

## Preparing a fixture library

Use Node 20 in the app directory. For a folder of already prepared test clips, set SFY_DEMO_DIR to that folder, with the seven mobility MP4s in its mobility subfolder. Keep it outside Git.

For the authorized raw recordings, run `node --import tsx integration/prepareDemos.mjs RAW_DIR NEW_OUTPUT_DIR FFMPEG_PATH` and point SFY_DEMO_DIR at the new directory. Use an existing parent folder outside the repository. This reads the originals and creates private low-resolution playback fixtures. It never uploads them.

The exception list in integration/demoSources.json follows DEMO_TRANSCRIPT_CORRECTIONS_2026-09-20.md lines 142–153 and 307–308 and the wave 9 and 10 transcript notes. It covers alternate names, duplicated extensions, the knee push-up segment and the mobility splits. Other names use the slug. Only the knee push-up retains sound for the playback check. Other clips are silent to keep background conversations out. Raw footage includes different cuts and lacks some replacement voice-overs. Do not use this library for release or narration timing sign-off.

## Checks

- `npm test` checks all logical aliases, the parser coverage baseline, 170 caption files, and origin isolation. The copied equipment table provides ladder names for the lookup tests. Equipment delivery is M17.
- `npm run test:media` runs the two on-disk inventory checks from exerciseVideos.test.ts lines 524–543 against real local assets, including the reverse uncaptioned-file check. It also verifies MP4 headers and media data. Missing configuration fails the suite.
- `npm run test:captions -- --library` launches local Chrome at 390 px. It tests cross-origin playback with an active English cue, byte range support, rejection of an unrelated origin, the missing-clip message, and browser decoding of every video and track. Without --library it runs only the knee push-up and fallback smoke test.
- `npm run demos` serves the private fixtures to http://localhost:3000 on loopback. Pass a different local app origin after -- if needed. Close the process after the walkthrough.

GitHub CI runs the public source and caption checks. The private inventory and Chrome checks run locally. The test bucket does not establish production Storage parity.
