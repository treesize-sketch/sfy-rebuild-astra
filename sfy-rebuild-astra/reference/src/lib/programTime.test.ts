/**
 * C-time (REVIEW.md): every live session must fit its tier cap — Efficient 45 min,
 * Optimal 60 min — as costed by tools-node/sfy_cost.mjs on the embedded BLOCK_SOURCES.
 *
 * Why this exists (2026-09-18): blocks were timed once, by hand, and recorded as
 * passing. When the cost model improved on Sep 2 (the app serves its own standard
 * warm-up, not the authored one) Drive stopped fitting and nothing noticed; the
 * CLI could also print "0 OVER" for any file when run without a tier. A test that
 * re-costs every session on every change closes both holes.
 *
 * Sessions already over when this landed are listed in tools-node/time_baseline.json.
 * That list can only shrink: a session not on it may not go over, one on it may not
 * get longer, and one that now fits must be removed (so the list stays honest).
 * Regenerate it only when the cost MODEL changes or after a trim — never to make a
 * program PR pass. See the header of tools-node/time_baseline.mjs.
 */
import { describe, expect, it } from "vitest";
import baseline from "../../tools-node/time_baseline.json";
import { costBlock, CAPS as CAPS_ } from "../../tools-node/sfy_cost.mjs";
import { TIMED_BLOCKS, TIERS, sessionId, overCap } from "../../tools-node/time_baseline.mjs";
import { BLOCK_SOURCES } from "./blockData";

type Costed = { week: string; head: string; seconds: number; error?: string };
const CAPS = CAPS_ as Record<string, number>;
const BASE = baseline as Record<string, number>;
const SLACK_SEC = 1; // rounding in the baseline file

describe("C-time: live sessions fit their tier cap", () => {
  for (const b of TIMED_BLOCKS as string[]) for (const t of TIERS as string[]) {
    const key = `${b}_${t}`;
    it(`${key}: no new or longer over-cap session`, () => {
      const sessions = costBlock(BLOCK_SOURCES[key]) as Costed[];
      expect(sessions.length, `${key} costed no sessions`).toBeGreaterThan(0);
      expect(sessions.filter((s) => s.error).map((s) => s.head), "sessions the cost model could not read").toEqual([]);

      const problems: string[] = [];
      for (const s of sessions) {
        if (s.seconds <= CAPS[t]) continue;
        const id = sessionId(key, s);
        const mins = (s.seconds / 60).toFixed(1);
        if (!(id in BASE)) problems.push(`NEW over cap: ${id} = ${mins} min (cap ${CAPS[t] / 60})`);
        else if (s.seconds > BASE[id] + SLACK_SEC) problems.push(`LONGER than baseline: ${id} = ${mins} min (was ${(BASE[id] / 60).toFixed(1)})`);
      }
      expect(problems, problems.join("\n")).toEqual([]);
    });
  }

  it("baseline lists only sessions that are still over (fixed ones must be removed)", () => {
    const stillOver = overCap(BLOCK_SOURCES) as Record<string, number>;
    const fixed = Object.keys(BASE).filter((id) => !(id in stillOver));
    expect(fixed, `now within cap: remove from tools-node/time_baseline.json (node tools-node/time_baseline.mjs)\n${fixed.join("\n")}`).toEqual([]);
  });
});
