// Match existing storage exactly. The only intentional version change is
// authored session cache v26, built separately in sessionCache.ts.
export const personalKeys = ["sfy_onboarding_guest", "sfy_snapshot", "sfy_checkout_plan", "sfy_funnel_uid"] as const;

export const deviceKeys = {
  ladders: (uid: string) => "sfy_ladder_rungs_" + uid,
  cardio: (uid: string) => "sfy_cardio_" + uid,
  skip: (uid: string) => "sfy_cardio_skip_" + uid,
  meals: (uid: string) => "sfy_meals_" + uid,
  checklist: (uid: string, day: string) => "sfy_nutri_checklist_" + uid + "_" + day,
  streak: (uid: string, day: string) => "sfy_nutri_streak_" + uid + "_" + day,
  nutritionWeek: (uid: string, day: string) => "sfy_nutriweek_" + uid + "_" + day,
  youthspan: (uid: string) => "sfy_youthspan_" + uid,
  ageCompare: (uid: string) => "sfy_age_compare_" + uid,
  introduced: (uid: string) => "sfy_introduced_" + uid,
  reacted: "sfy_reacted",
  note: (screen: string, uid?: string) => "sfy_note_seen_" + screen + "_" + (uid || "anon"),
  intro: (block: string, uid: string) => "sfy_blockintro_" + block + "_" + uid,
  tour: (uid?: string) => "sfy_tour_seen_" + (uid || "anon"),
  install: (uid: string) => "sfy_a2hs_" + uid,
  shelved: (uid: string, doc: string) => "sfy_shelved_" + uid + "_" + doc,
  restart: (uid: string, start: string) => "sfy_cycle_restart_declined_" + uid + "_" + start,
  today: (uid: string, date: string, session?: string) => "sfy_today_" + uid + "_" + date + (session ? "_" + session : ""),
  firstSession: (uid: string) => "sfy_first_session_" + uid,
  snapshotEmail: "sfy_snapshot_email_saved",
  funnelFired: "sfy_funnel_fired",
  anonymous: "sfy_funnel_anon",
  meta: "sfy_meta_fired",
} as const;

export const sessionKeys = ["sfy_funnel_source", "sfy_funnel_utm_campaign", "sfy_funnel_utm_content",
  "sfy_funnel_utm_medium", "sfy_funnel_utm_source", "sfy_funnel_sid"] as const;

export function clearSignedOutPersonalState(storage?: Pick<Storage, "removeItem"> | null) {
  for (const key of personalKeys) {
    try { storage?.removeItem(key); } catch { /* Blocked browser storage. */ }
  }
}
