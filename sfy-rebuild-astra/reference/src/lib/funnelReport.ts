// Read-only funnel rollup. Unique people, not raw event rows.
//
// The link is the one the app writes at account creation: an identity_stitch
// doc { anonId, uid } in funnel_events, plus the same pair on later events
// (account_created carries both). See funnelIdentityStitchDoc.
//
// Every step is a stored funnel_events name. start_trial and purchase are the
// webhook rows server_start_trial and server_purchase. Counts are unique
// people, stitched on anonId and uid the same way as the earlier steps.

import { createHash, timingSafeEqual } from "node:crypto";

export const FUNNEL_REPORT_TIMEZONE = "America/New_York";

export const FUNNEL_REPORT_STEPS = [
  "onboarding_view",
  "q1",
  "q6",
  "reveal_viewed",
  "reveal_auth_open",
  "reveal_auth_abandon",
  "account_created",
  "checkout_start",
  "start_trial",
  "purchase",
  "snapshot_view",
  "snapshot_started",
  "results_viewed",
  "email_submitted",
] as const;

export type FunnelReportStep = (typeof FUNNEL_REPORT_STEPS)[number];

/** Every report step has a stored event. */
export const COUNTED_STEPS = FUNNEL_REPORT_STEPS;

export type CountedStep = FunnelReportStep;

/**
 * Breakdown dimensions the funnel writer does not store.
 * utm_medium, utm_campaign, utm_content, utm_source, source, and start_level
 * are stored. A missing value still buckets as "(not recorded)".
 */
export const FIELDS_NOT_STORED = [] as const;

export const QA_SIGNUP_CAMPAIGN = "qa_signup_audit";
/** Prod checks for snapshot tracking. Same exclusion as the signup audit. */
export const QA_SNAPSHOT_CAMPAIGN = "qa_snapshot_tracking_check";
const QA_CAMPAIGNS = new Set<string>([QA_SIGNUP_CAMPAIGN, QA_SNAPSHOT_CAMPAIGN]);
const NOT_RECORDED = "(not recorded)";
const ONBOARDING_PATH = "/onboarding";

export type FunnelReportInput = {
  event?: unknown;
  ts?: unknown;
  anonId?: unknown;
  uid?: unknown;
  source?: unknown;
  path?: unknown;
  utm_campaign?: unknown;
  utm_content?: unknown;
  utm_medium?: unknown;
  /** Stored program the reveal assigns: onramp | standard. */
  start_level?: unknown;
  trainingStatus?: unknown;
  startingLevel?: unknown;
  level?: unknown;
};

export type StepCounts = Record<CountedStep, number>;

export type FunnelReport = {
  steps: Record<FunnelReportStep, number>;
  mapping: {
    onboarding_view: "landing_view";
    onboarding_view_path: "/onboarding";
    q1: "onboarding_q1";
    q6: "onboarding_q6";
    reveal_viewed: "reveal_viewed";
    reveal_auth_open: "reveal_auth_open";
    reveal_auth_abandon: "reveal_auth_abandon";
    account_created: "account_created";
    checkout_start: "checkout_started";
    start_trial: "server_start_trial";
    purchase: "server_purchase";
    snapshot_view: "snapshot_view";
    snapshot_started: "snapshot_started";
    results_viewed: "results_viewed";
    email_submitted: "email_submitted";
  };
  fieldsNotStored: typeof FIELDS_NOT_STORED;
  breakdowns: {
    utm_medium: Record<string, StepCounts>;
    utm_campaign: Record<string, StepCounts>;
    utm_content: Record<string, StepCounts>;
    source: Record<string, StepCounts>;
    startingLevel: Record<string, StepCounts>;
  };
  excluded: { qaCampaign: number; testAccounts: number };
};

const MAPPING: FunnelReport["mapping"] = {
  onboarding_view: "landing_view",
  onboarding_view_path: ONBOARDING_PATH,
  q1: "onboarding_q1",
  q6: "onboarding_q6",
  reveal_viewed: "reveal_viewed",
  reveal_auth_open: "reveal_auth_open",
  reveal_auth_abandon: "reveal_auth_abandon",
  account_created: "account_created",
  checkout_start: "checkout_started",
  start_trial: "server_start_trial",
  purchase: "server_purchase",
  snapshot_view: "snapshot_view",
  snapshot_started: "snapshot_started",
  results_viewed: "results_viewed",
  email_submitted: "email_submitted",
};

type Row = {
  index: number;
  event: string;
  ts: string;
  anon: string | null;
  uid: string | null;
  source: string | null;
  path: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_medium: string | null;
  start_level: string | null;
  startingLevel: string | null;
  trainingStatus: string | null;
  level: string | null;
};

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80);
  return cleaned ? cleaned : null;
}

function id(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > 128) return null;
  return cleaned;
}

function anonKey(anon: string): string {
  return `a:${anon}`;
}

function uidKey(uid: string): string {
  return `u:${uid}`;
}

/** SHA-256 both sides so a length mismatch cannot skip the compare. */
export function bearerMatches(authorization: string | null | undefined, secret: string): boolean {
  const match = typeof authorization === "string" ? /^Bearer\s+(\S+)\s*$/i.exec(authorization) : null;
  const presented = match?.[1] ?? "";
  const a = createHash("sha256").update(presented).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

/** Trim, lowercase, drop blanks, keep first-seen order. */
export function mergeExclusionEmails(serverList: readonly string[], publicList: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of [...serverList, ...publicList]) {
    const email = raw.trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    out.push(email);
  }
  return out;
}

/** Comma-separated Firebase uids. Not lowercased: uid case is significant. */
export function parseExcludeUids(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const uid = part.trim();
    if (!uid || seen.has(uid)) continue;
    seen.add(uid);
    out.push(uid);
  }
  return out;
}

function parseYmd(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return { y, m, d };
}

function nextYmd(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** Offset of `timeZone` at `utcMs`, in milliseconds (ET is negative). */
function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const bag: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  let hour = Number(bag.hour);
  let day = Number(bag.day);
  let month = Number(bag.month);
  let year = Number(bag.year);
  if (hour === 24) {
    hour = 0;
    const rolled = new Date(Date.UTC(year, month - 1, day + 1));
    year = rolled.getUTCFullYear();
    month = rolled.getUTCMonth() + 1;
    day = rolled.getUTCDate();
  }
  const asUtc = Date.UTC(year, month - 1, day, hour, Number(bag.minute), Number(bag.second));
  return asUtc - utcMs;
}

/** UTC instant of midnight on this calendar day in America/New_York. */
export function etMidnightIso(ymd: string): string | null {
  const parsed = parseYmd(ymd);
  if (!parsed) return null;
  const guess = Date.UTC(parsed.y, parsed.m - 1, parsed.d, 0, 0, 0);
  let utc = guess - zoneOffsetMs(guess, FUNNEL_REPORT_TIMEZONE);
  utc = guess - zoneOffsetMs(utc, FUNNEL_REPORT_TIMEZONE);
  return new Date(utc).toISOString();
}

/**
 * Inclusive ET dates. `endIso` is exclusive: midnight ET on the day after `to`.
 * Null when either value is not a real YYYY-MM-DD, or from is after to.
 */
export function etDayWindow(from: string, to: string): { startIso: string; endIso: string } | null {
  const startDay = parseYmd(from);
  const endDay = parseYmd(to);
  if (!startDay || !endDay) return null;
  if (from > to) return null;
  const startIso = etMidnightIso(from);
  const endIso = etMidnightIso(nextYmd(endDay.y, endDay.m, endDay.d));
  if (!startIso || !endIso) return null;
  return { startIso, endIso };
}

function emptyCounts(): StepCounts {
  return {
    onboarding_view: 0,
    q1: 0,
    q6: 0,
    reveal_viewed: 0,
    reveal_auth_open: 0,
    reveal_auth_abandon: 0,
    account_created: 0,
    checkout_start: 0,
    start_trial: 0,
    purchase: 0,
    snapshot_view: 0,
    snapshot_started: 0,
    results_viewed: 0,
    email_submitted: 0,
  };
}

function stepFor(row: Row): CountedStep | null {
  switch (row.event) {
    case "landing_view":
      return row.path === ONBOARDING_PATH ? "onboarding_view" : null;
    case "onboarding_q1":
      return "q1";
    case "onboarding_q6":
      return "q6";
    case "reveal_viewed":
      return "reveal_viewed";
    case "reveal_auth_open":
      return "reveal_auth_open";
    case "reveal_auth_abandon":
      return "reveal_auth_abandon";
    case "account_created":
      return "account_created";
    case "checkout_started":
      return "checkout_start";
    case "server_start_trial":
      return "start_trial";
    case "server_purchase":
      return "purchase";
    case "snapshot_view":
      return "snapshot_view";
    case "snapshot_started":
      return "snapshot_started";
    case "results_viewed":
      return "results_viewed";
    case "email_submitted":
      return "email_submitted";
    default:
      return null;
  }
}

function toRow(input: FunnelReportInput, index: number): Row | null {
  if (typeof input.ts !== "string" || !input.ts) return null;
  const event = text(input.event);
  if (!event) return null;
  const start_level = text(input.start_level);
  const startingLevel = text(input.startingLevel);
  const trainingStatus = text(input.trainingStatus);
  const level = text(input.level);
  return {
    index,
    event,
    ts: input.ts,
    anon: id(input.anonId),
    uid: id(input.uid),
    source: text(input.source),
    path: text(input.path),
    utm_campaign: text(input.utm_campaign),
    utm_content: text(input.utm_content),
    utm_medium: text(input.utm_medium),
    start_level,
    startingLevel,
    trainingStatus,
    level,
  };
}

function firstTouch(rows: Row[], pick: (row: Row) => string | null): string {
  const ordered = rows
    .filter((row) => row.event !== "identity_stitch")
    .sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.index - b.index));
  for (const row of ordered) {
    const value = pick(row);
    if (value) return value;
  }
  return NOT_RECORDED;
}

function bump(table: Record<string, StepCounts>, key: string, steps: ReadonlySet<CountedStep>): void {
  const bucket = table[key] ?? emptyCounts();
  table[key] = bucket;
  for (const step of steps) bucket[step] += 1;
}

export function buildFunnelReport(input: {
  events: readonly FunnelReportInput[];
  startIso: string;
  endIso: string;
  excludeUids?: readonly string[];
}): FunnelReport {
  const exclude = new Set(input.excludeUids ?? []);
  const rows: Row[] = [];
  input.events.forEach((event, index) => {
    const row = toRow(event, index);
    if (!row) return;
    if (row.ts < input.startIso || row.ts >= input.endIso) return;
    rows.push(row);
  });

  const parent = new Map<string, string>();
  const find = (key: string): string => {
    let root = parent.get(key) ?? key;
    if (!parent.has(key)) parent.set(key, key);
    const trail: string[] = [];
    while (root !== parent.get(root)) {
      trail.push(root);
      root = parent.get(root) ?? root;
    }
    for (const node of trail) parent.set(node, root);
    parent.set(key, root);
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const row of rows) {
    if (row.anon && row.uid) union(anonKey(row.anon), uidKey(row.uid));
  }

  type Person = { uids: Set<string>; qa: boolean; events: Row[] };
  const people = new Map<string, Person>();
  const personFor = (key: string): Person => {
    const root = find(key);
    const existing = people.get(root);
    if (existing) return existing;
    const created: Person = { uids: new Set(), qa: false, events: [] };
    people.set(root, created);
    return created;
  };

  for (const row of rows) {
    const key = row.anon ? anonKey(row.anon) : row.uid ? uidKey(row.uid) : null;
    if (!key) continue;
    const person = personFor(key);
    if (row.uid) person.uids.add(row.uid);
    if (row.utm_campaign && QA_CAMPAIGNS.has(row.utm_campaign)) person.qa = true;
    person.events.push(row);
  }

  const steps = emptyCounts();
  const breakdowns: FunnelReport["breakdowns"] = {
    utm_medium: {},
    utm_campaign: {},
    utm_content: {},
    source: {},
    startingLevel: {},
  };
  const excluded = { qaCampaign: 0, testAccounts: 0 };

  for (const person of people.values()) {
    const hit = new Set<CountedStep>();
    for (const row of person.events) {
      const step = stepFor(row);
      if (step) hit.add(step);
    }
    if (hit.size === 0) continue;
    const testAccount = [...person.uids].some((uid) => exclude.has(uid));
    if (person.qa) excluded.qaCampaign += 1;
    if (testAccount) excluded.testAccounts += 1;
    if (person.qa || testAccount) continue;

    for (const step of hit) steps[step] += 1;
    const level = firstTouch(
      person.events,
      (row) => row.start_level || row.startingLevel || row.trainingStatus || row.level
    );
    bump(breakdowns.source, firstTouch(person.events, (row) => row.source), hit);
    bump(breakdowns.utm_campaign, firstTouch(person.events, (row) => row.utm_campaign), hit);
    bump(breakdowns.utm_content, firstTouch(person.events, (row) => row.utm_content), hit);
    bump(breakdowns.utm_medium, firstTouch(person.events, (row) => row.utm_medium), hit);
    bump(breakdowns.startingLevel, level, hit);
  }

  return {
    steps,
    mapping: MAPPING,
    fieldsNotStored: FIELDS_NOT_STORED,
    breakdowns,
    excluded,
  };
}
