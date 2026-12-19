# Proposed local access rules

Run npm run test:rules with Java 21 and Node 20. The CLI starts disposable Auth and Firestore emulators on loopback using demo-sfy-rebuild. For local app testing, run npm run emulators separately and set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 and FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 for the app process. No service account is required.

| Path | Client access |
|---|---|
| users/{uid} | Owner get, create and merge. All five billing fields are server-owned. No client delete. |
| workouts/{uid}/sessions/{id} | Owner get and list, owner writes and deletes with week/block/day IDs |
| workouts/{uid}/sessionHistory/{id}, workouts/{uid}/meta/prs | Owner read, create and update |
| longevity_tests/{uid}/sessions/{id}, chats/{uid}, chats/{uid}/conversations/{id} | Owner read and write |
| gamification/{uid} | Owner read, create and update |
| community_posts/{id}, community_members/{uid} | Signed-in readers. Author creates posts, members can increment one known reaction. Owner manages membership. |
| feedback/{id} | Signed-in owner creates open feedback only |
| leads/{id} | Create-only with source and email for legacy capture. Use rate-limited routes for new writes. |
| messages/{id}, funnel_events/{id}, snapshot_handoffs/{id}, stripeEvents/{id} | Server only. Contact must use the verified server adapter at M41. |
| Storage demos/** | Single-object read only. Asset checks belong to M16. |

Other client paths default to denied. Console rules were unavailable. Compare sanitized rules and representative fixtures before claiming replacement readiness at M57. No rules have been deployed.
