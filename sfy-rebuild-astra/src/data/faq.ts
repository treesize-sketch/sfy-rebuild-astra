import { PRICING } from "@/lib/site";
// Public FAQ copy.
//
// /faq ships FAQ_GROUPS. Money is first (pricing copy pack 2026-09-28): three
// questions, shown open. The other groups sit under "More questions".
// PRICING_FAQ is the older /pricing list, kept under that same disclosure.
//
// `id` is the deep-link anchor. Footer still points at #software-vs-human.
// Don't rename #money.

export type Faq = { q: string; a: string; id?: string };

// Locked 2026-09-19. Pricing under the cards and the homepage close. Do not add a
// % threshold or "30 days". The FAQ answer is WEEK22_GUARANTEE_FAQ_A.
export const WEEK22_GUARANTEE_SHORT =
  "Retest at Week 22. If your Youthspan score hasn't improved and you did the work, full refund.";

export const WEEK22_GUARANTEE_FAQ_Q = "What if it doesn't work for me?";

export const WEEK22_GUARANTEE_FAQ_A =
  "Retest at Week 22. If your Youthspan score hasn't improved and you did the work, you get a full refund.";

// Public /faq #software-vs-human. Homepage close-of-value uses the same words
// so / and /faq cannot drift. This is the visitor-facing answer (no Gemini).
export const SOFTWARE_VS_HUMAN_A =
  "The program is Derek's, workout by workout. Software handles the daily adjustments, meal photo feedback, and questions, inside rules Derek set. It can't invent exercises or change the program. Every workout was written by Derek.";

export type FaqGroup = {
  id: string;
  title: string;
  items: Faq[];
};

export const MONEY_FAQ: Faq[] = [
  {
    q: "Will I be charged during the free week?",
    id: "free-trial",
    a: `No. Monthly and annual start with ${PRICING.trialDays} days free. You add a card at the start and Stripe holds it. We never see it. We email you before the free week ends. Cancel in Settings before then and you pay nothing. If you don't cancel, your card is charged for the plan you picked when the free week ends. The 22-week pass is one payment and never renews.`,
  },
  {
    q: WEEK22_GUARANTEE_FAQ_Q,
    id: "guarantee",
    a: WEEK22_GUARANTEE_FAQ_A,
  },
  {
    q: "How is this different from hiring a trainer?",
    id: "vs-trainer",
    a: "A month of SFY costs less than one session with most trainers. You get the program I've coached for twenty years, every workout written by me, adjusted to your day. What you don't get at this price is me watching your sets.",
  },
];

export const FAQ_GROUPS: FaqGroup[] = [
  {
    id: "money",
    title: "Money",
    items: MONEY_FAQ,
  },
  {
    id: "getting-started",
    title: "Getting started",
    items: [
      {
        q: "I haven't trained in years. Is this for me?",
        id: "new-to-training",
        a: "Yes, if you can get up and down off the floor, even with help from your hands. The Snapshot tells us where you are and the first weeks start there. If a test is beyond you today, skip it. That's data too.",
      },
      {
        q: "What is a Youthspan score?",
        id: "youthspan-score",
        a: "Five tests you can do at home: single-leg balance, floor sit-to-stand, dead hang, chair stands, reaction time. We compare the results you enter with fixed targets. Your score gives you a starting point. You retest at Week 22 and see what moved.",
      },
      {
        q: "What equipment do I need?",
        id: "equipment",
        a: "Minimum: a pair of adjustable dumbbells and a pull-up bar or something to hang from. A gym works too. Tell the app what you have and the sessions use that.",
      },
      {
        q: "How much time does it take?",
        id: "time",
        a: "Most Optimal days land around 50 minutes. There is also an Efficient tier when the week is tight - shorter sessions that still move the same capacities. Short on sleep or a joint is cranky? Say so and that day's workout can shrink instead of getting skipped.",
      },
      {
        q: "Is there an app?",
        id: "is-there-an-app",
        a: "It runs in your phone's browser. Add it to your home screen and it works like any app: today's session, tracking, your scores. No download, no app store.",
      },
    ],
  },
  {
    id: "the-training",
    title: "The training",
    items: [
      {
        q: "What if I have a bad knee, shoulder, or back?",
        id: "injuries",
        a: "Tell the app what hurts and the session swaps around it. Derek has spent twenty years training people with old injuries. If something is actually injured, see a professional first; this is not medical advice.",
      },
      {
        q: "What happens if I miss a week?",
        id: "miss-a-week",
        a: "You pick up where you left off. The program is 22 weeks of training, not 22 calendar weeks. Nothing resets.",
      },
      {
        q: "Do I have to eat plant-based?",
        id: "plant-based",
        a: "No. The training is the same either way. The nutrition guidance is plant-first and built around the Daily Five, a short checklist centered on a big salad and a serving of beans. No calorie counting, no logging.",
      },
      {
        q: "Is this for men or women?",
        id: "men-or-women",
        a: "Both. It's for anyone who wants to stay strong, capable and independent for decades. The tests and the program are the same; the loads are yours.",
      },
      {
        q: "What happens after Week 22?",
        id: "after-week-22",
        a: "Retest week. You redo the five tests and see the change. Then you start the next cycle with new numbers. Most people keep going; the program has an end, the practice doesn't.",
      },
    ],
  },
  {
    id: "derek-and-the-method",
    title: "Derek and the method",
    items: [
      {
        q: "Who wrote this?",
        id: "who-wrote-this",
        a: "Derek Tresize. B.S. in Biology, ACE certified, WNBF pro bodybuilder, plant-based for all twenty years of his coaching. Every workout and every demo video is his, filmed in his gym.",
      },
      {
        q: "Is any of this AI?",
        id: "software-vs-human",
        a: SOFTWARE_VS_HUMAN_A,
      },
    ],
  },
];

// Older /pricing questions, shown under "More questions". Deep-link ids that
// live on /faq are omitted here so a hash on this page cannot collide with
// the canonical /faq answer if someone copies a link.
export const PRICING_FAQ: Faq[] = [
  {
    q: "Is this a template dressed up as a coach?",
    id: "template-or-coach",
    a: "No. It's one 22-week periodized program that Derek wrote, every workout, every progression. It uses a rotating emphasis periodization, which means it rotates what you're trying to progress each training phase, and the targets are the capacities we lose fastest as we age: strength, muscle mass, muscle power, cardiovascular endurance, and balance. What changes day to day is the delivery. Tell it your shoulder is cranky and today's pressing gets swapped, not skipped. Tell it you have 25 minutes and you get a real 25-minute session, not a truncated one.",
  },
  {
    q: "Who actually wrote this?",
    a: "Derek Tresize, plant-based for all twenty years of his coaching, with a B.S. in Biology, an ACE-CPT, and a WNBF pro bodybuilding card. Every workout in the program is one he wrote, and the exercise demos are him, filmed in his own gym. The app delivers his coaching and adjusts it to your day; it doesn't invent training. There's more about him on the About page.",
  },
  {
    q: "What happens after Week 22?",
    a: "Week 22 is retest week: you redo the same five tests you took in the Youthspan Snapshot and see what moved. That's the point of the whole thing, a start line, a finish line, and a number that changed. After that you keep training with the same system on a new cycle. The program has an end; the practice doesn't.",
  },
  {
    q: "Do I have to eat plant-based?",
    a: "No. The training is the training either way. But the nutrition side is built plant-first and that's the whole reason it exists. Eating for muscle on plants is a different job, and almost nothing else treats it that way. It's the Daily Five: notice what you ate, one big salad, a serving of beans or lentils or tofu, a serving of plants at every meal, and one more that flexes to what you're training for. No gram targets, no weighing, no logging every bite.",
  },
  {
    q: "How much of this is software and how much is a person?",
    a: "The training methodology is 100% human-designed. Derek wrote the complete 22-week program in advance, every workout, progression, and coaching cue. The software manages daily workout delivery and handles real-time adjustments for your time, equipment, and recovery. For meal photo analysis and conversational Q&A, Spotter works within Derek's programmed guardrails and cannot invent exercises, alter program structures, or override your plan.",
  },
];
