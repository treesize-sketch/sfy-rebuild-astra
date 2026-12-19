import { describe, it, expect } from "vitest";
import { recommendTier } from "./tier";

describe("recommendTier", () => {
  describe("no data", () => {
    it("defaults to Foundation with a friendly rationale when no markers are provided", () => {
      const r = recommendTier({});
      expect(r.skillTier).toBe("foundation");
      // regressionsOn is false when there are no scored markers (foundation-by-default,
      // not a red flag) — the rationale explains it's provisional.
      expect(r.rationale).toMatch(/until we have your test numbers/i);
    });

    it("ignores NaN and undefined marker values", () => {
      const r = recommendTier({ balanceSeconds: NaN, floorSitRise: undefined });
      expect(r.skillTier).toBe("foundation");
      expect(r.rationale).toMatch(/until we have your test numbers/i);
    });
  });

  describe("red flags force Foundation + regressions on", () => {
    it("balance under 10s is a red flag regardless of other markers", () => {
      const r = recommendTier({
        balanceSeconds: 5,
        floorSitRise: 10,
        deadHangSeconds: 120,
        pushups: 40,
        chairStandSeconds: 4,
      });
      expect(r.skillTier).toBe("foundation");
      expect(r.regressionsOn).toBe(true);
      expect(r.rationale).toMatch(/balance/i);
    });

    it("floor sit-rise under 6 is a red flag", () => {
      const r = recommendTier({ floorSitRise: 4, balanceSeconds: 60, deadHangSeconds: 120, pushups: 40 });
      expect(r.skillTier).toBe("foundation");
      expect(r.regressionsOn).toBe(true);
      expect(r.rationale).toMatch(/floor/i);
    });

    it("zero push-ups is a red flag (elderly / rehabbing)", () => {
      const r = recommendTier({ pushups: 0, balanceSeconds: 60, floorSitRise: 10, deadHangSeconds: 120 });
      expect(r.skillTier).toBe("foundation");
      expect(r.regressionsOn).toBe(true);
      expect(r.rationale).toMatch(/push-ups/i);
    });
  });

  describe("tier bands (no red flags)", () => {
    it("all strong markers → Advanced", () => {
      const r = recommendTier({
        balanceSeconds: 60,
        floorSitRise: 10,
        deadHangSeconds: 120,
        pushups: 30,
        chairStandSeconds: 5,
      });
      expect(r.skillTier).toBe("advanced");
      expect(r.regressionsOn).toBe(false);
    });

    it("mid-range markers → Intermediate", () => {
      const r = recommendTier({
        balanceSeconds: 25,
        floorSitRise: 7,
        deadHangSeconds: 30,
        pushups: 10,
        chairStandSeconds: 8,
      });
      expect(r.skillTier).toBe("intermediate");
      expect(r.regressionsOn).toBe(false);
    });

    it("weak-but-safe markers → Foundation with regressions on", () => {
      const r = recommendTier({
        balanceSeconds: 15, // above red-flag threshold (>=10)
        floorSitRise: 7,   // above red-flag threshold (>=6)
        deadHangSeconds: 10,
        pushups: 3,
        chairStandSeconds: 15,
      });
      expect(r.skillTier).toBe("foundation");
      expect(r.regressionsOn).toBe(true);
    });
  });

  describe("chairStandSeconds semantics (lower is better)", () => {
    it("very fast chair stand awards the top point", () => {
      const r = recommendTier({ chairStandSeconds: 4, balanceSeconds: 60, floorSitRise: 10, deadHangSeconds: 120, pushups: 30 });
      expect(r.skillTier).toBe("advanced");
    });

    it("slow chair stand doesn't crash the average when everything else is elite", () => {
      // 4 strong markers + 1 zero-point marker averages to (2+2+2+2+0)/5 = 1.6 → boundary
      // The strict inequality `avg < 1.6` means intermediate here.
      const r = recommendTier({ chairStandSeconds: 12, balanceSeconds: 60, floorSitRise: 10, deadHangSeconds: 120, pushups: 30 });
      expect(r.skillTier).toBe("advanced");
    });
  });
});
