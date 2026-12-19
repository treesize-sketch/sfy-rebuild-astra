// /vs comparison pages — audit D5.3 and D1.4.
//
// Vora runs dozens of /compare and /alternatives pages capturing exactly the
// high-intent comparison search SFY is absent from, and these pages double as
// objection answers ("is this a template", "why not just do it myself").
//
// Naming Vora as an AI coach is deliberate (Derek, 2026-08-13): it is how they
// describe themselves, and dodging the word on a comparison page reads like we're
// hiding something. This page is where someone is already asking the question.
//
// HONESTY RULE for this file, and the thing to preserve if you edit it: every
// line in `theirStrength` and `rows[].them` is what the competitor says about
// itself on its own public site, as captured in the heycatch site audit of
// 2026-08-13. Do not add a claim about a rival that you cannot point at on their
// page — an unfair comparison page is worth less than no comparison page.
//
// TODO(derek): re-check each rival's site before you link these publicly, and
// again every quarter. Prices and features move.
//
// TODO(derek), 2026-08-14: the Price rows for Younger, Sarvita and Vora say we
// don't quote a number we can't read on their own site — because that's true, I
// couldn't. Sarvita's page says "Download Sarvita free" and never names a paid
// price; Vora's site renders client-side and returned nothing readable. If you
// can see their real prices from a browser, fill those cells in — a comparison
// table with a blank price column is the one row buyers most want.

import { PRICING } from "@/lib/site";

export type ComparisonRow = { attribute: string; sfy: string; them: string };

// SFY "Price" cells. Dollars come from PRICING so /vs cannot drift from /pricing.
export const SFY_PRICE = `$${PRICING.monthly}/month, $${PRICING.annual}/year, or a $${PRICING.pass} Program Pass`;

export type Comparison = {
  slug: string;
  /** Their product name as they write it. */
  name: string;
  /** Page <h1>. */
  title: string;
  metaTitle: string;
  metaDescription: string;
  /** One honest sentence on what they're genuinely good at. Leads the page. */
  theirStrength: string;
  /** Who should pick them instead. Named plainly, before we make our own case. */
  pickThemIf: string;
  pickSfyIf: string;
  rows: ComparisonRow[];
  faq: { q: string; a: string }[];
};

export const COMPARISONS: Comparison[] = [
  {
    // Added 2026-08-14. The audit names Sarvita as the CLOSEST ICP match on the
    // whole board — "the biological-age longevity coach whose 45+ 'one number'
    // buyer maps tightest onto SFY's youthspan ICP" — and action plan item 8
    // names "Sarvita alternative" as intent SFY currently misses entirely. It
    // was the one obvious /vs page that didn't exist.
    //
    // Sourced from sarvita.app, fetched 2026-08-14. Their pricing is NOT on that
    // page, so there is no price row here — see the TODO at the top of this file.
    slug: "sarvita",
    name: "Sarvita",
    title: "SFY Coach vs Sarvita",
    metaTitle: "SFY Coach vs Sarvita — biological age from your watch, or a program you do?",
    metaDescription:
      "An honest comparison: Sarvita reads Apple Health to score your biological age. SFY Coach is a 22-week strength, balance and grip program with five physical tests you actually perform, retested at Week 22.",
    theirStrength:
      "Sarvita describes itself as an AI longevity coach that turns your VO2 Max, HRV and body composition into one number — your biological age — then coaches you to lower it. It is genuinely good at the part it owns: if you already wear an Apple Watch, it reads what your body is doing without you logging anything, and it covers nutrition, cardio, strength, mobility and sleep in one place. It's free to download and the biological-age check costs nothing.",
    pickThemIf:
      "you're on an iPhone, you already wear a watch that tracks VO2 max and HRV, and the thing you want is one number that summarises all of it, updated continuously without you doing anything.",
    pickSfyIf:
      "you want the training itself, not the dashboard — and you want a measurement you performed rather than one your watch inferred. Five physical tests, a 22-week program a coach wrote, and the same five tests again at the end.",
    rows: [
      { attribute: "Category", sfy: "A 22-week strength, balance and grip program", them: "A longevity coaching app scored on biological age" },
      { attribute: "Who it's for", sfy: "Adults who want to stay strong and capable, plant-based or plant-curious", them: "Longevity-minded iPhone users" },
      { attribute: "The number it gives you", sfy: "Youthspan score from five tests you perform — balance, floor sit-to-stand, dead hang, chair stand, reaction time", them: "Biological age computed from VO2 max, HRV and body composition in Apple Health" },
      { attribute: "Physical test", sfy: "Yes — you do the five, at Week 0 and again at Week 22", them: "No — it reads what your devices already tracked" },
      { attribute: "Named coach", sfy: "Derek Tresize wrote every block and progression, and he's on the site", them: "Kirill Shirinkin is named as the creator; the coaching itself is the app's" },
      { attribute: "Plant-based method", sfy: "Plant-first Daily Five, no gram targets, no weighing", them: "Meal tracking from a photo, not built around one way of eating" },
      { attribute: "Free option", sfy: "Youthspan Snapshot, free with no account; then 7 days free with a card on monthly or annual", them: "Free download and a free biological-age check" },
      { attribute: "Where it runs", sfy: "Web app, works on any phone", them: "iPhone, on Apple Health data" },
    ],
    faq: [
      {
        q: "Is a Youthspan score the same thing as biological age?",
        a: "No, and the difference is the whole reason to pick one over the other. Sarvita's biological age comes from what your watch measured — VO2 max, heart rate variability, body composition. A Youthspan score comes from five things you actually do: stand on one leg, get off the floor, hang from a bar, stand up from a chair five times, and react to a signal. One tells you what your cardiovascular system looks like in the data. The other tells you what your body can still do on a Tuesday.",
      },
      {
        q: "I don't have an Apple Watch. Can I still use SFY Coach?",
        a: "Yes. Nothing here needs a wearable. The five tests need a chair, a wall, a bar to hang from and about five minutes. If you do wear one, keep wearing it; we just don't ask it for anything yet.",
      },
      {
        q: "Could I use both?",
        a: "Plenty of people would. They answer different questions, and a biological-age number from your watch doesn't tell you what to train on Thursday. If you want to see how they compare, take the free Youthspan Snapshot — no account, no card — and put its five results next to whatever your watch has been telling you.",
      },
    ],
  },
  {
    slug: "younger",
    name: "Younger",
    title: "SFY Coach vs Younger",
    metaTitle: "SFY Coach vs Younger — which longevity fitness program fits you?",
    metaDescription:
      "An honest comparison: Younger is a video-guided program for women 50+. SFY Coach is a 22-week adaptive strength, balance and grip program, plant-based, scored by a Youthspan retest.",
    theirStrength:
      "Younger describes itself as a science-backed, video-guided fitness program for women 50+, and it is unusually clear about exactly who it is for. It leads with a wall of named, age-stamped member stories — the kind of proof we don't have yet — and a 4.9/5 rating.",
    pickThemIf:
      "you want follow-along video workouts you can press play on, you want to see a lot of women your age who've already done it, and you'd rather not think about programming at all.",
    pickSfyIf:
      "you want a measured start and finish — five tests, a Youthspan score, a retest at Week 22 — and a program that changes when your shoulder hurts or you only have 25 minutes, rather than the same video for everyone that week.",
    rows: [
      { attribute: "Category", sfy: "A 22-week strength, balance and grip program", them: "A video-guided fitness program for women 50+" },
      { attribute: "Who it's for", sfy: "Adults who want to stay strong and capable, plant-based or plant-curious", them: "Women 50+" },
      { attribute: "Shape of the program", sfy: "One 22-week periodized block with a retest at the end", them: "Video-guided program you follow along with" },
      { attribute: "Named coach", sfy: "Derek Tresize — named, credentialed and on the site", them: "The program is the brand; their page leads with member stories" },
      { attribute: "Price", sfy: SFY_PRICE, them: "Not listed here — we only quote a rival\u2019s price when we can read it on their own site" },
      { attribute: "Physical test", sfy: "Five tests you perform at Week 0 and again at Week 22", them: "Not part of how the program is described" },
      { attribute: "Adapts to your day", sfy: "Yes — sleep, soreness, injuries, time and equipment change today's session", them: "Not something they advertise" },
      { attribute: "Measured outcome", sfy: "Youthspan score from five tests, retested Week 22", them: "Outcome stats quoted for the program overall" },
      { attribute: "Plant-based method", sfy: "Plant-first Daily Five, no gram targets, no weighing", them: "Not the centre of the offer" },
      { attribute: "Free option", sfy: "Youthspan Snapshot, free with no account; then 7 days free with a card on monthly or annual", them: "Not sourced — check their own site" },
      { attribute: "Proof on the site today", sfy: "None yet — we're pre-launch and say so", them: "Named member stories and a 4.9/5 rating" },
    ],
    faq: [
      {
        q: "Is SFY Coach only for women?",
        a: "No. Younger is explicitly a program for women 50+. SFY Coach is for adults of any gender who want to stay strong and independent for decades.",
      },
      {
        q: "Does SFY Coach have video demonstrations like Younger?",
        a: "Yes, but they work differently. Younger is follow-along video sessions. SFY gives you the session as a plan you work through at your own pace, with Derek's demo video and cues on any movement that's new to you.",
      },
      {
        q: "Younger has testimonials and SFY doesn't. Why should I trust this?",
        a: "Straight answer: we're earlier than they are, and we're not going to invent quotes to close the gap. What we can offer instead is a free Youthspan Snapshot that gives you a real number about your own body before you pay anything. Monthly and annual include 7 days free with a card after that. The Program Pass is one payment, with no trial.",
      },
    ],
  },
  {
    slug: "vora",
    name: "Vora",
    title: "SFY Coach vs Vora",
    metaTitle: "SFY Coach vs Vora — health data app or a 22-week program?",
    metaDescription:
      "An honest comparison: Vora is an all-in-one AI health coaching app built around wearable data. SFY Coach is a 22-week strength, balance and grip program with a Youthspan retest.",
    theirStrength:
      "Vora describes itself as an all-in-one health coaching app — an AI longevity and healthspan coach — and its real strength is data. It reads your wearables (Apple Health, Oura, WHOOP, Garmin), turns the numbers into daily direction, has native iOS and Android apps, a permanent free tier with no card, and a Sources page for the science behind its claims.",
    pickThemIf:
      "you already wear a ring or a watch, you want one app to interpret recovery and readiness across everything you track, and you want to start without giving anyone a card.",
    pickSfyIf:
      "you don't want more dashboards — you want the actual training. SFY is one written 22-week program from a coach with 20 years of practice, tested at the start and retested at Week 22, with plant-based nutrition built in rather than bolted on.",
    rows: [
      { attribute: "Category", sfy: "A written 22-week strength and longevity program", them: "An all-in-one coaching app built on wearable data" },
      { attribute: "Wearable integrations", sfy: "Not today", them: "Apple Health, Oura, WHOOP, Garmin" },
      { attribute: "Named coach", sfy: "Derek Tresize — every block, every progression, and he\u2019s on the site", them: "Built from the data you track" },
      { attribute: "Measured outcome", sfy: "Youthspan score from five physical tests, retested Week 22", them: "A health score from tracked data" },
      { attribute: "Plant-based method", sfy: "Plant-first Daily Five, no gram targets, no weighing", them: "Habit guidance across the whole day" },
      { attribute: "Free option", sfy: "Youthspan Snapshot, free with no account; then 7 days free with a card on monthly or annual", them: "Free tier, no card" },
      { attribute: "Physical test", sfy: "Five tests you perform at Week 0 and again at Week 22", them: "Scores are read from tracked data, not a test you take" },
      { attribute: "Price", sfy: SFY_PRICE, them: "Not listed here — we only quote a rival\u2019s price when we can read it on their own site" },
      { attribute: "Apps", sfy: "Web app, works on a phone", them: "Native iOS and Android" },
    ],
    faq: [
      {
        q: "Does SFY Coach sync with my Oura or Apple Watch?",
        a: "Not today. Vora's whole design is around reading wearables; SFY asks you a couple of short questions instead — how you slept, what's sore, how long you've got — and adapts the session from your answers. If wearable sync is what you're shopping for, Vora is the better fit right now.",
      },
      {
        q: "Can I try SFY Coach without giving a card?",
        a: `Yes. The Youthspan Snapshot is free, takes about five minutes and needs no account. It gives you a real Youthspan score from five tests. Monthly and annual then start with 7 days free and do ask for a card; cancel during those 7 days and you won't be charged. The $${PRICING.pass} Program Pass is one payment, with no trial.`,
      },
      {
        q: "Both apps use AI. What's actually different?",
        a: "Where the training comes from. Vora builds around the data you track. SFY's program was written by Derek in advance as one periodized 22-week system, and the software delivers it a day at a time and adjusts it to how your week is actually going — it isn't assembling a session out of your step count. Same category of tool, different thing underneath it.",
      },
    ],
  },
  {
    slug: "diy",
    name: "doing it yourself",
    title: "SFY Coach vs doing it yourself",
    metaTitle: "SFY Coach vs DIY training — when a program beats a spreadsheet",
    metaDescription:
      "An honest comparison: what you get from free programming and a spreadsheet, versus a 22-week periodized strength, balance and grip program with a Youthspan retest at Week 22.",
    theirStrength:
      "Programming for yourself is free, completely flexible, and if you've been lifting for years you probably already know most of what a beginner program would tell you. Plenty of people do this well for decades.",
    pickThemIf:
      "you enjoy the planning as much as the training, you already have a progression scheme you trust, and you're consistent without anyone noticing whether you showed up.",
    pickSfyIf:
      "the plan is the part that keeps falling apart — you train hard for six weeks, life happens, and you restart from scratch. As one of our audience put it: you don't have a motivation problem, you have a system problem.",
    rows: [
      { attribute: "Category", sfy: "A 22-week strength, balance and grip program someone else wrote", them: "Your own programming, assembled from free sources" },
      { attribute: "Price", sfy: SFY_PRICE, them: "Free" },
      { attribute: "Free option", sfy: "Youthspan Snapshot, free with no account; then 7 days free with a card on monthly or annual", them: "All of it, if you count your own time as free" },
      { attribute: "Named coach", sfy: "Derek Tresize — 20 years of practice, written in advance as one 22-week system", them: "You, from whatever you can find" },
      { attribute: "What happens on a bad week", sfy: "The session changes — less load, less time, a swap around the sore joint", them: "You skip, then improvise, then restart" },
      { attribute: "Physical test", sfy: "Five tests at the start, the same five at Week 22", them: "However you choose to measure — most people don't" },
      { attribute: "Balance, grip, power, VO2", sfy: "Programmed in from the start — the qualities that decline fastest with age", them: "Usually the first thing left out" },
      { attribute: "Plant-based method", sfy: "Plant-first Daily Five, built in", them: "Separate problem, usually unsolved" },
    ],
    faq: [
      {
        q: "I've trained for years. Is there anything here for me?",
        a: "The five tests will tell you in about five minutes, and they're free. If your balance, grip and chair-stand numbers already sit well ahead of your age, you probably don't need us. Most experienced lifters find one or two of the five sit well behind the others, usually balance or power, because they're the easy ones to leave out of a program. Those are the ones worth your next 22 weeks.",
      },
      {
        q: "Why pay for programming I could find free?",
        a: "You could, and plenty of people do it well. The difference isn't the exercises — it's that the plan survives a bad week, that balance and power stay in the program instead of quietly dropping out, and that there's a retest at the end telling you whether the last 22 weeks actually moved anything.",
      },
      {
        q: "What if I want to keep my own program?",
        a: "Then keep it. Take the free Youthspan Snapshot anyway and use the five test results to decide what your own program is missing.",
      },
    ],
  },
];

export function getComparison(slug: string): Comparison | undefined {
  return COMPARISONS.find((c) => c.slug === slug);
}
