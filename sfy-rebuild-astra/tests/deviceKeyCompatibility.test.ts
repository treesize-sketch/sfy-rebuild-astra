import { expect, it } from "vitest";
import { clearSignedOutPersonalState, deviceKeys as k, personalKeys, sessionKeys } from "@/lib/deviceKeys";

it("reads the original uid, date, slot and shared keys without migrating the phone", () => {
  expect([k.ladders("a"), k.cardio("a"), k.skip("a"), k.meals("a"), k.checklist("a","d"), k.streak("a","d"),
    k.nutritionWeek("a","d"), k.youthspan("a"), k.ageCompare("a"), k.introduced("a"), k.reacted,
    k.note("home","a"), k.note("home"), k.intro("push","a"), k.tour("a"), k.install("a"), k.shelved("a","id"),
    k.restart("a","start"), k.today("a","d"), k.today("a","d","id"), k.firstSession("a")]).toEqual([
    "sfy_ladder_rungs_a","sfy_cardio_a","sfy_cardio_skip_a","sfy_meals_a","sfy_nutri_checklist_a_d",
    "sfy_nutri_streak_a_d","sfy_nutriweek_a_d","sfy_youthspan_a","sfy_age_compare_a","sfy_introduced_a",
    "sfy_reacted","sfy_note_seen_home_a","sfy_note_seen_home_anon","sfy_blockintro_push_a","sfy_tour_seen_a",
    "sfy_a2hs_a","sfy_shelved_a_id","sfy_cycle_restart_declined_a_start","sfy_today_a_d","sfy_today_a_d_id","sfy_first_session_a",
  ]);
  expect(sessionKeys).toContain("sfy_funnel_sid");
});

it("sign-out clears only shared personal data and keeps both members' progress and dedupe records", () => {
  const kept = [k.ladders("a"), k.ladders("b"), k.meals("a"), k.meals("b"), k.cardio("a"),
    k.meta, k.firstSession("b"), k.snapshotEmail, k.funnelFired, k.anonymous, "sfy_sess_v25_push_w1_d0_efficient_full_gym"];
  expect(personalKeys).toEqual(["sfy_onboarding_guest", "sfy_snapshot", "sfy_checkout_plan", "sfy_funnel_uid"]);
  const keys = new Set([...personalKeys, ...kept]);
  clearSignedOutPersonalState({ removeItem: key => keys.delete(key) });
  expect([...keys]).toEqual(kept);
  expect(() => clearSignedOutPersonalState({ removeItem: () => { throw Error("blocked"); } })).not.toThrow();
});
