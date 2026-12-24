// Snapshot → six questions.
//
// Snapshot collects an age, five test values, and an optional email. After
// scoring it has a score and a weakest-test name. The only onboarding answer
// that overlaps is age, mapped onto ageBand. birthYear is the same age turned
// into a year for the optional scoring card. Nothing else is filled in.
//
// Handoff: an unguessable id in the URL, looked up on the server. The Week 1
// email uses that link, so a new browser does not need localStorage. The same
// browser also writes sfy_snapshot as a backup when token creation fails.
//
// The public read is age plus the Youthspan score. Email and the five test
// values stay on the server. The score is the number they already saw. It is
// not a Week 0 baseline.

export const SNAPSHOT_STORAGE_KEY = "sfy_snapshot";
export const SNAPSHOT_HANDOFF_COLLECTION = "snapshot_handoffs";

export type SnapshotAgeBand = "under30" | "30-44" | "45-64" | "65+";

export type SnapshotProfileSeed = {
  ageBand?: SnapshotAgeBand;
  birthYear?: number;
};

const HANDOFF_ID_RE = /^[A-Za-z0-9_-]{20,40}$/;

/** Our four bands, from a raw age. Matches the onboarding ageBand choices. */
export function bandForAge(age: number): SnapshotAgeBand | null {
  if (!Number.isFinite(age) || age <= 0 || age > 120) return null;
  const years = Math.round(age);
  if (years < 30) return "under30";
  if (years < 45) return "30-44";
  if (years < 65) return "45-64";
  return "65+";
}

export function coerceSnapshotAge(age: unknown): number | null {
  const n = typeof age === "number" ? age : typeof age === "string" && age.trim() !== "" ? Number(age) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > 120) return null;
  return Math.round(n);
}

/** Youthspan score, rounded into 0 to 100. A non-number is missing. */
export function coerceSnapshotScore(score: unknown): number | null {
  const n = typeof score === "number" ? score : typeof score === "string" && score.trim() !== "" ? Number(score) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Age only. birthYear is that age as a year, not a second answer. */
export function profileFromSnapshotAge(age: unknown, nowYear = new Date().getFullYear()): SnapshotProfileSeed {
  const years = coerceSnapshotAge(age);
  const ageBand = years == null ? null : bandForAge(years);
  if (!ageBand || years == null) return {};
  return { ageBand, birthYear: nowYear - years };
}

export function isSnapshotHandoffId(value: string | null | undefined): value is string {
  return typeof value === "string" && HANDOFF_ID_RE.test(value);
}

export function handoffRecord(
  input: { age?: unknown; score?: unknown; weakArea?: unknown },
  now = new Date().toISOString()
): { age: number | null; score: number | null; weakArea: string | null; createdAt: string } {
  const age = coerceSnapshotAge(input.age);
  const score = coerceSnapshotScore(input.score);
  const weakArea =
    typeof input.weakArea === "string" && input.weakArea.trim()
      ? input.weakArea.trim().slice(0, 80)
      : null;
  return { age, score, weakArea, createdAt: now };
}

/** Score and weak area for the plan-path email. The public GET does not return weak area. */
export function captureHandoffFields(data: unknown): { age: number | null; score: number | null; weakArea: string | null } {
  const row = handoffRecord(
    data && typeof data === "object" ? (data as { age?: unknown; score?: unknown; weakArea?: unknown }) : {}
  );
  return { age: row.age, score: row.score, weakArea: row.weakArea };
}

/** What the browser is allowed to see. Email and the five test values never leave the server. */
export function publicHandoff(data: unknown): { age: number | null; score: number | null } {
  if (!data || typeof data !== "object") return { age: null, score: null };
  const row = data as { age?: unknown; score?: unknown };
  return { age: coerceSnapshotAge(row.age), score: coerceSnapshotScore(row.score) };
}

export function publicHandoffAge(data: unknown): { age: number | null } {
  return { age: publicHandoff(data).age };
}

export function snapshotAgeFromStorage(raw: string | null | undefined): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { age?: unknown };
    return coerceSnapshotAge(parsed?.age);
  } catch {
    return null;
  }
}

/** Score only. Stored test values are ignored on purpose. */
export function snapshotScoreFromStorage(raw: string | null | undefined): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { score?: unknown };
    return coerceSnapshotScore(parsed?.score);
  } catch {
    return null;
  }
}

export function snapshotOnboardingHref(handoffId?: string | null): string {
  const q = new URLSearchParams();
  q.set("source", "snapshot");
  if (handoffId && isSnapshotHandoffId(handoffId)) q.set("snap", handoffId);
  return `/onboarding?${q.toString()}`;
}

export function snapshotQuestionsUrl(appUrl: string, handoffId?: string | null): string {
  const base = appUrl.replace(/\/$/, "");
  return `${base}${snapshotOnboardingHref(handoffId)}`;
}

/** Index of the first quiz step that has no answer yet. 0 when the first step is blank. */
export function firstUnansweredIndex(
  steps: readonly { key: string }[],
  known: Partial<Record<string, unknown>> | null | undefined
): number {
  const i = steps.findIndex((step) => {
    const value = known?.[step.key];
    return value == null || value === "";
  });
  return i === -1 ? steps.length : i;
}

const lifetime = 7 * 24 * 60 * 60 * 1000;
export function freshSnapshot(timestamp: unknown, now = Date.now()) {
  if (typeof timestamp !== "string") return false;
  const time = Date.parse(timestamp);
  return Number.isFinite(time) && new Date(time).toISOString() === timestamp &&
    time <= now && now - time < lifetime;
}

export function freshSnapshotBackup(raw: string | null | undefined, now = Date.now()) {
  try {
    return raw && freshSnapshot(JSON.parse(raw)?.at, now) ? raw : null;
  } catch { return null; }
}
