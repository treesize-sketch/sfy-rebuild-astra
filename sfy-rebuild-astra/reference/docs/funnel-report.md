# Internal funnel report

Read-only counts for agents. `GET /api/internal/funnel-report` reads `funnel_events` and returns JSON counts. It does not write.

## Env

Set on the server (Vercel → Settings → Environment Variables), then redeploy. `FUNNEL_REPORT_SECRET` is read per request.

| Name | Required | Purpose |
|---|---|---|
| `FUNNEL_REPORT_SECRET` | yes | Bearer token. Unset or blank → **503**. Missing or wrong bearer → **401**. Compared in constant time. |
| `FUNNEL_REPORT_EXCLUDE_UIDS` | no | Comma-separated Firebase uids to drop, in addition to the comp lists. |
| `COMP_EMAILS` | no | Existing server comp list. Resolved to uids with Firebase Admin and excluded. |
| `NEXT_PUBLIC_COMP_EMAILS` | no | Same exclusion, if that list is still set. Resolved server-side. Never returned. |
| `FIREBASE_ADMIN_CREDENTIALS` | yes | Already used by billing. Without it the route returns **503**. |

## Curl

```bash
curl -sS \
  -H "Authorization: Bearer $FUNNEL_REPORT_SECRET" \
  "https://sfy-coach.vercel.app/api/internal/funnel-report?from=2026-10-01&to=2026-10-07"
```

`from` and `to` are `YYYY-MM-DD`. Both days are inclusive America/New_York midnights. The response `end` is exclusive (midnight ET on the day after `to`).

The same call from the repo:

```bash
FUNNEL_REPORT_SECRET=... node scripts/funnel-report.mjs \
  --base https://sfy-coach.vercel.app --from 2026-10-01 --to 2026-10-07
```

## What a count is

One person, not one event. Guest steps carry `anonId`. At account creation the app writes `identity_stitch` (`anonId` + `uid`) and stamps `uid` on later events. Those ids are joined, then counted once per step. The response has no emails, uids, anonymous ids, names, or IPs.

People are dropped when any of their events has `utm_campaign=qa_signup_audit`, or when their uid is on the comp lists or `FUNNEL_REPORT_EXCLUDE_UIDS`.

## Event names

| Step | Stored event |
|---|---|
| Onboarding view | `landing_view` with `path` `/onboarding` only. `/` and `/pricing` are the same event and are not this step. |
| Q1 | `onboarding_q1` |
| Q6 | `onboarding_q6` |
| Reveal viewed | `reveal_viewed` |
| Reveal auth open | `reveal_auth_open` |
| Reveal auth abandon | `reveal_auth_abandon` |
| Account created | `account_created` |
| Checkout start | `checkout_started` |
| Server-confirmed StartTrial | `server_start_trial`. The client event `trial_started` is not this step and is not counted. |
| Server-confirmed Purchase | `server_purchase`. |

Both are unique people, stitched on `anonId` and `uid` like the earlier steps. A person who did not reach one is a zero, not null.

Breakdowns are first-touch `utm_medium`, `utm_campaign`, `utm_content`, `source`, and starting level. The writer stores `utm_medium`, `utm_campaign`, `utm_content`, `utm_source`, source, and `start_level` (`onramp` or `standard`). Missing values are `(not recorded)`. `fieldsNotStored` is empty. Older docs may also carry `startingLevel`, `trainingStatus`, or `level`; `start_level` wins when it is present.
