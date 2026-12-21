// Named quotes for public surfaces.
//
// Home reads TESTIMONIALS via TestimonialWall (Ryan → Bill → Nafis).
// Pricing quotes live in PRICING_TESTIMONIALS and render only under the /pricing
// cards. Do not import the pricing stack on home or Snapshot results.
//
// ⚠️ "Ray" is a beta-test BOT ACCOUNT (BETA_REPORT_RAY_2026-07-26.md). Never
// quote him. Mic McConnell is deceased. Never quote him. Larkin is pending, not on this
// stack. Nafis has no outcome chip until a muscle line is in his own words.
// Card 3 on home is omitted until Derek's review pipeline fills it.

export type Testimonial = {
  /** First name, or a full name when the person asked to be named that way. */
  name: string;
  age?: number;
  /** Shown in place of a numeric age, e.g. "50+". */
  ageText?: string;
  /**
   * Context tag shown on home instead of age (blueprint 2026-09-19 §3).
   * Pricing renders age or ageText, and omits both when neither is set.
   */
  tag?: string;
  /** Quiet meta under the name, e.g. "Coached by Derek" or "SFY member". */
  label: string;
  quote: string;
  /** Measured outcome chip. Omit when the person did not give one. */
  outcome?: string;
  /** e.g. "/testimonials/linda.jpg". Omit and the card shows initials. */
  photo?: string;
};

export type PricingQuote = Testimonial;

/** Home proof chrome. Marcella locks 2026-09-19.
 *  2026-09-19 polish: the decade H2 and honesty sentence are not rendered.
 *  Strings stay so they cannot drift if a later title is chosen. */
export const HOME_PROOF_HEADING =
  "Some of these people have trained with Derek for over a decade.";
export const HOME_PROOF_SUB =
  "No press logos, no five-star badge. The program is new. These are the credentials behind it, and you can check every one.";

/** Homepage wall. Capability → adherence → usability. No fat-loss quotes. */
export const TESTIMONIALS: Testimonial[] = [
  {
    name: "Ryan",
    age: 39,
    tag: "Root Force client",
    label: "Coached by Derek · Root Force client",
    quote:
      "Derek takes a holistic and individual approach to training, focusing on your individual goals and putting together really thoughtful fitness plans. I have seen outstanding results in my strength, mobility and overall cardiovascular fitness.",
  },
  {
    name: "Bill",
    age: 72,
    tag: "client for 13 years",
    label: "Coached by Derek · Root Force client",
    quote:
      "I have been a client of Rootforce for 13 years… Working with Derek has kept me motivated. He is encouraging and supportive.",
    outcome: "Client for 13 years",
  },
  {
    name: "Nafis",
    age: 33,
    tag: "uses the app each week",
    label: "SFY member",
    quote: "I love the app! Super easy to use and jump into. And super customizable.",
  },
];

/** Pricing only. Veronica, then Mike, then Katy, then Nafis. Ryan stays on the homepage. */
export const PRICING_TESTIMONIALS: PricingQuote[] = [
  {
    name: "Veronica",
    age: 58,
    label: "SFY member",
    quote:
      "I am older now and out of shape, so I like that the app gives you the opportunity to modify the workouts. Overall, it's a great program and even if you are older or think you are too out of shape, I would encourage anyone to give it a try!",
  },
  {
    name: "Mike Ellison",
    ageText: "50+",
    label: "client for 8 years",
    quote:
      "…he is the nicest and most personable trainer you will ever meet, and he works with folks of all different ages and fitness levels. He helped me recover from several injuries and transform my entire diet and physique after years of a sedentary lifestyle.",
  },
  {
    name: "Katy",
    age: 49,
    label: "Coached by Derek",
    quote:
      "My results using a whole food plant based diet simply amazed me. Yes, it's a lot of work, but the results speak for themselves.",
    outcome: "+11 lb lean mass · −7 lb fat in 12 weeks",
  },
  {
    name: "Nafis",
    label: "uses the app each week",
    quote: "I love the app! Super easy to use and jump into. And super customizable.",
  },
];
