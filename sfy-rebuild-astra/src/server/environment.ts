import { paywallMode } from "../lib/access";
type Environment = Readonly<Record<string, string | undefined>>;

// Admit only explicitly verifiable test
// settings. Add each provider's validation with its adapter, before use.
export function assertTestEnvironment(env: Environment) {
  for (const [name, value] of Object.entries(env)) {
    const key = name.toUpperCase();
    if (/^NEXT_PUBLIC_(ADMIN|COMP|COACHING)_EMAILS$/.test(key)) {
      throw new Error("Public allowlists are disabled: " + name);
    }
    if (!value) continue;
    if (key === "VERCEL_ENV" || key === "VERCEL_TARGET_ENV") {
      if (!["development", "preview"].includes(value)) {
        throw new Error("Unapproved deployment environment: " + name);
      }
      continue;
    }
    if (key === "FIREBASE_AUTH_EMULATOR_HOST" && value === "127.0.0.1:9099") continue;
    if (key === "FIRESTORE_EMULATOR_HOST" && value === "127.0.0.1:8080") continue;
    if (key === "GEMINI_EMULATOR_URL" && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(value) && URL.canParse(value)) continue;
    if (/^STRIPE_(MONTHLY|ANNUAL|22WEEK)_PRICE_ID$/.test(key) && /^price_[A-Za-z0-9_]+$/.test(value)) continue;
    if (key === "STRIPE_SECRET_KEY" && /^sk_test_[a-zA-Z0-9]+$/.test(value)) continue;
    if (key === "NEXT_PUBLIC_FIREBASE_PROJECT_ID" && value === "demo-sfy-rebuild") continue;
    if (key === "NEXT_PUBLIC_APP_URL") {
      // Native URL errors carry the original input, including credentials.
      if (!URL.canParse(value)) throw new Error("Invalid application URL");
      const url = new URL(value);
      if (["http:", "https:"].includes(url.protocol) &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
          !url.username && !url.password) continue;
    }
    if (/^(NEXT_PUBLIC_)?(STRIPE_|FIREBASE_|FIRESTORE_|GOOGLE_|GCLOUD_|GEMINI_|MAILCHIMP_|RESEND_|META_|SENTRY_|APP_URL$)/.test(key)) {
      throw new Error("Unapproved service configuration: " + name);
    }
  }
}

// Provider adapters must obtain configuration here at initialization,
// including when launched outside Next. Never hand out process.env itself.
export function readServiceConfig(env: Environment = process.env) {
  const snapshot = { ...env };
  assertTestEnvironment(snapshot);
  return Object.freeze({
    appUrl: snapshot.NEXT_PUBLIC_APP_URL,
    firebaseProjectId: snapshot.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    stripeSecretKey: snapshot.STRIPE_SECRET_KEY,
  });
}

export function geminiEmulator(env: Environment = process.env) {
  const snapshot = { ...env };
  assertTestEnvironment(snapshot);
  return snapshot.GEMINI_EMULATOR_URL;
}

export function requireLocalFirebase(env: Environment = process.env) {
  if (env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" ||
      env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9099" ||
      env.GOOGLE_APPLICATION_CREDENTIALS || env.FIREBASE_ADMIN_CREDENTIALS ||
      (env.GCLOUD_PROJECT && env.GCLOUD_PROJECT !== "demo-sfy-rebuild")) {
    throw new Error("Local Auth and Firestore emulators required");
  }
}

export function localReview() {
  return process.env.NODE_ENV === "development" && !process.env.VERCEL_ENV;
}

export function foodEmulator(env: Environment = process.env) {
  const base=env.FOOD_EMULATOR_URL;
  if(!base)return undefined;
  if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base)||!URL.canParse(base))throw Error("Local catalog required");
  return base;
}

export function communityReview(host:string|null,env:Environment=process.env){
  if(!host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)||env.VERCEL_ENV||env.VERCEL_TARGET_ENV)return false;
  if(env.NODE_ENV!=="development"&&env.SFY_COMMUNITY_REVIEW!=="demo-sfy-rebuild")return false;
  try{requireLocalFirebase(env);return true;}catch{return false;}
}

export function staffSetting(key:"ADMIN_EMAILS"|"COACHING_EMAILS"|"COMP_EMAILS"){
  return process.env[key];
}
export function accessMode(env:Environment=process.env){
  return paywallMode(env.NEXT_PUBLIC_PAYWALL_MODE);
}

export function billingConfig(){
  const config=readServiceConfig();
  return {
    ...config,
    monthly: {priceId: process.env.STRIPE_MONTHLY_PRICE_ID},
    annual: {priceId: process.env.STRIPE_ANNUAL_PRICE_ID},
    pass: {priceId: process.env.STRIPE_22WEEK_PRICE_ID},
  };
}

export function mailFixture(env:Environment=process.env){
  const base=env.SFY_MAIL_EMULATOR;
  if(!base)return undefined;
  if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base)||!URL.canParse(base))throw Error("Local mail fixture required");
  return base;
}

export function foundingEnvironment(env:Environment=process.env) {
  return { VERCEL_ENV: env.VERCEL_ENV, FOUNDING_SEATED_OVERRIDE: env.FOUNDING_SEATED_OVERRIDE };
}
