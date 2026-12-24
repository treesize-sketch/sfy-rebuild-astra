"use client";
import {useEffectEvent,useRef,type CSSProperties,useState,useEffect,useSyncExternalStore} from "react";
import {useRouter} from "next/navigation";
import {onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signInWithPopup,GoogleAuthProvider,getAdditionalUserInfo} from "firebase/auth";
import {localFirebase} from "@/lib/firebase";
import {hasAccess} from "@/lib/access";
import {defaultUnitForLocale} from "@/lib/weightUnits";
import {patchProfile} from "@/stores/profile";
import {isOnRamp} from "@/lib/onRamp";
import {trackMetaEvent} from "@/lib/metaPixel";
import type {UserProfile} from "@/lib/profile";
import PlanReveal from "@/components/PlanReveal";
import LivePlanCard from "@/components/LivePlanCard";
import {BUILDING_HEADLINE,PLAN_BUILD_PAUSE_MS} from "@/lib/planCard";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Suspense} from "react";
import {useAuth} from "@/lib/auth-context";
import {SignIn} from "@/components/MemberShell";
import {REVEAL_COPY} from "@/lib/revealPolish";
import {NAME_STEP_LABEL,quizStepCounter} from "@/lib/onboardingSteps";
import {introProofLine,introOfferLine,introQ1Line,ONBOARDING_INTRO,isPaidLinkPlan,showOnboardingIntro} from "@/lib/onboardingIntro";
import {resolveChosenPlan,planForReveal,revealCta,unchosenPlanTerms,revealAuthNext,revealAuthOffer,revealAuthTitle,otherPlanChoices,type StoredCheckoutPlan,parseCheckoutPlan,writeStoredCheckoutPlan,runRevealCheckout} from "@/lib/checkoutPlan";
import {guestProgressFromQuiz,readGuestOnboarding,resumeQuizPosition,writeGuestOnboarding,
} from "@/lib/guestOnboarding";
import {newLeadEventId} from "@/lib/metaEvents";
import {PLAN_PATH_EMAIL, planPathCaptureBody, planPathEmailLooksOff, sendPlanPathCapture, showPlanPathEmailField, snapshotEmailAlreadySaved} from "@/lib/snapshotPlanEmail";
import {freshSnapshotBackup,coerceSnapshotScore,snapshotScoreFromStorage,firstUnansweredIndex,isSnapshotHandoffId,profileFromSnapshotAge,snapshotAgeFromStorage,SNAPSHOT_STORAGE_KEY} from "@/lib/snapshotCarry";
import {checkoutFunnelFields,startLevelForReveal,stitchFunnelAnonToUid,fireFunnelEvent,newlyAnsweredOnboardingQuestions} from "@/lib/funnelEvents";
type ChatMsg = { role: "coach" | "user"; text: string };

// ---------- QUIZ DEFINITION ----------
// The tap-to-select fast path. Every required field maps to a set of options, so
// it's fully deterministic — it can never loop or misread an answer. Shared by the
// "skip the chat" button below.

type Choice = { value: string; label: string; hint?: string };
type ChoiceStep = {
  key: "primaryGoal" | "trainingStatus" | "ageBand" | "dietaryPreference" | "timeTier" | "equipmentTier";
  title: string;
  subtitle?: string;
  /** What this answer actually changes. Shown under every question — being
   * asked your age with no reason attached is what made a first-time user
   * uncomfortable enough to say he'd have quit before the payment page.
   *
   * KEEP THESE TO ONE SHORT SENTENCE (2026-08-10). They had grown to 25–35 words
   * each, which put a paragraph above every question and turned a two-minute
   * quiz into homework. Derek: "busy, wordy and complicated... we want people to
   * feel like we're taking the reins and freeing up their headspace for them,
   * not adding to it." The reader needs to know the answer matters, not to
   * understand the mechanism. Detail belongs in Settings, not above a choice. */
  why: string;
  choices: Choice[];
};

const STEPS: ChoiceStep[] = [
  {
    key: "primaryGoal",
    title: "What are you here to build?",
    subtitle: REVEAL_COPY.signupLead,
    why: "Decides what gets protected when a session has to be cut short.",
    choices: [
      { value: "longevity", label: "Longevity", hint: "Stay strong and independent for the long haul" },
      { value: "physique", label: "Build muscle", hint: "Add lean size and shape" },
      { value: "performance", label: "Performance", hint: "Athletic power and conditioning" },
      { value: "fat_loss", label: "Fat loss", hint: "Lean out and lose fat" },
      { value: "balanced", label: "A bit of everything", hint: "Look good, feel good, live long" },
    ],
  },
  {
    key: "trainingStatus",
    title: "How active are you right now?",
    why: "Helps your coach tailor guidance to where you're starting.",
    choices: [
      { value: "sedentary", label: "Just getting started", hint: "Not training regularly" },
      { value: "light", label: "Lightly active", hint: "1–2 sessions a week" },
      { value: "moderate", label: "Regularly active", hint: "3–4 sessions a week" },
      { value: "serious", label: "Very active", hint: "5+ sessions a week" },
    ],
  },
  {
    key: "ageBand",
    title: "Which age range are you in?",
    why: REVEAL_COPY.ageWhy,
    choices: [
      { value: "under30", label: "Under 30" },
      { value: "30-44", label: "30–44" },
      { value: "45-64", label: "45–64" },
      { value: "65+", label: "65+" },
    ],
  },
  {
    key: "dietaryPreference",
    title: "How do you eat?",
    why: "Changes your food ideas only. Your training is the same either way.",
    choices: [
      { value: "vegan", label: "Vegan", hint: "100% plant-based" },
      { value: "mostly_plant", label: "Mostly plant-based", hint: "Plant-forward with some flexibility" },
      { value: "omnivore", label: "Omnivore", hint: "Everything's on the table" },
    ],
  },
  {
    key: "timeTier",
    title: "How many days a week can you train?",
    subtitle: REVEAL_COPY.timeSubtitle,
    why: "Both tracks cover the same 22 weeks. The 3-day one is written tighter.",
    choices: [
      { value: "efficient", label: "About 3 days", hint: "Efficient track" },
      { value: "optimal", label: "About 4 days", hint: "Optimal track" },
    ],
  },
  {
    key: "equipmentTier",
    title: "Where will you train, and with what?",
    why: "Your sessions only ever show exercises you can actually do.",
    choices: [
      { value: "full_gym", label: "Full gym", hint: "Commercial gym, or barbell + rack + machines at home" },
      { value: "home_basic", label: "Home basics", hint: "Dumbbells and/or bands, maybe a bench" },
      { value: "bodyweight", label: "Bodyweight", hint: "Little to no equipment" },
    ],
  },
];

function ageChoiceLabel(band: string | undefined): string {
  const step = STEPS.find((s) => s.key === "ageBand");
  return step?.choices.find((c) => c.value === band)?.label ?? "";
}

function subscribe(){return ()=>{};}
function storage(){try{return window.localStorage;}catch{return null;}}
export default function Page(){
  return <Suspense fallback={<p>Loading questions…</p>}><Start/></Suspense>;
}
function Start(){
  const params=useSearchParams();
  const ready=useSyncExternalStore(subscribe,()=>true,()=>false);
  const {user,loading}=useAuth();
  if(!ready||(loading&&!user))return <main className="shell">Opening your plan…</main>;
  const isLogin=params.get("login")==="true";
  if (isLogin && !user)return <SignIn/>;
  if(isLogin&&user)return <main className="shell"><Link className="btn-primary" href="/dashboard">Open your program</Link></main>;
  return <Quiz key={params.toString()}/>;
}

type Carry = {age:unknown;score:unknown};
function Quiz(){
  const id=useSearchParams().get("snap");
  const [remote,resolve]=useState<Carry|null>(null);
  useEffect(()=>{
    if(!isSnapshotHandoffId(id))return;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),3500);
    let active=true;
    void fetch(`/api/snapshot-handoff?id=${encodeURIComponent(id)}`,{signal:controller.signal,cache:"no-store"})
      .then(response=>response.ok?response.json():null)
      .catch(()=>null)
      .then(row=>{
        clearTimeout(timer);
        if(active)resolve({age:row?.age,score:row?.score});
      });
    return ()=>{active=false;clearTimeout(timer);controller.abort();};
  },[id]);
  if(isSnapshotHandoffId(id)&&!remote)return <main className="shell">Opening your Snapshot…</main>;
  return <Questions remote={remote}/>;
}
function Questions({remote}:{remote:Carry|null}){
  const searchParams=useSearchParams();
  const snapId=searchParams.get("snap");
  const snapshotArrival=searchParams.get("source")==="snapshot"||searchParams.get("from")==="snapshot"||isSnapshotHandoffId(snapId);
  const queryPlan = resolveChosenPlan(searchParams.toString(), null);
  const chosenPlan = queryPlan;
  const paidLink = isPaidLinkPlan(queryPlan);
  const quizSteps=STEPS;
  const [saved]=useState(()=>readGuestOnboarding(storage()));
  const [backup]=useState(()=>{
    if(snapshotArrival && snapId===null)try{return freshSnapshotBackup(storage()?.getItem(SNAPSHOT_STORAGE_KEY));}catch{}
    return null;
  });
  const [seed]=useState(()=>saved?.answers.ageBand ? {} :
    profileFromSnapshotAge(remote ? remote.age : snapshotAgeFromStorage(backup)));
  const snapshotAgeBand=seed.ageBand;
  const [emailAlreadySaved,setEmailAlreadySaved]=useState(()=>snapshotEmailAlreadySaved(storage()));
  const [weekEmail,setWeekEmail]=useState("");
  const [weekEmailLooksOff,setWeekEmailLooksOff]=useState(false);
  const weekEmailRef=useRef<HTMLInputElement>(null);
  const [known,setKnown]=useState<Partial<UserProfile>>(()=>({
    ...seed,...(saved?.answers as Partial<UserProfile>),...(saved?.name&&!saved.needName?{name:saved.name}:{})
  }));
  const [automaticAge,setAutomaticAge]=useState(!!snapshotAgeBand);
  const resume=saved?resumeQuizPosition({...saved,answers:{...seed,...saved.answers}}):{quizIndex:0,onNameStep:false};
  const [quizIndex,setQuizIndex]=useState(resume.quizIndex);
  const [onNameStep,setOnNameStep]=useState(resume.onNameStep);
  const [nameInput,setName]=useState(saved?.name??"");
  const [complete,setComplete]=useState(!!saved?.complete&&!!saved.name&&firstUnansweredIndex(STEPS,known)===STEPS.length);
  const [showIntro,setShowIntro]=useState(()=>saved?
    showOnboardingIntro({answeredCount:Object.keys(saved.answers).length,complete,snapshotArrival,paidLink}):
    showOnboardingIntro({answeredCount:0,complete:false,snapshotArrival,paidLink}));
  const [mode,setMode]=useState<"chat"|"quiz">("quiz");
  const [history,log]=useState<ChatMsg[]>([]);
  const [text,type]=useState("");
  const [busy,wait]=useState(false);
  useEffect(()=>{
    // A prefill must not become a permanent guest answer on page load.
    const answers={...known};
    if(automaticAge && answers.ageBand===snapshotAgeBand)delete answers.ageBand;
    writeGuestOnboarding(guestProgressFromQuiz({answers,name:known.name||nameInput,
      needName:!known.name,step:onNameStep?-1:quizIndex,complete}),storage());
  },[automaticAge,snapshotAgeBand,known,nameInput,onNameStep,quizIndex,complete]);
  const [building,build]=useState(false);
  const beginReveal=()=>build(true);
  useEffect(()=>{
    if(!building)return;
    const timer=window.setTimeout(()=>{
      setComplete(true);
      build(false);
    }, PLAN_BUILD_PAUSE_MS);
    return ()=>clearTimeout(timer);
  },[building]);
  useEffect(()=>{if(queryPlan)writeStoredCheckoutPlan(queryPlan);},[queryPlan]);
  const submitName = () => {
    const name=nameInput.trim();
    if(!name)return;
    setKnown({...known,name});
    setOnNameStep(false);
    beginReveal();
  };
  const pick = (key:ChoiceStep["key"],value:string)=>{
    const merged={...known,[key]:value};
    if(key==="ageBand")setAutomaticAge(false);
    if(key==="ageBand" && value!==known.ageBand)delete merged.birthYear;
    for(const answered of newlyAnsweredOnboardingQuestions(known,merged))
      fireFunnelEvent(answered.event,{question:answered.question});
    setKnown(merged);
    const next=quizSteps.findIndex((s,i)=>i>quizIndex&&!(s.key==="ageBand"&&snapshotArrival&&merged.ageBand));
    const missing=firstUnansweredIndex(quizSteps,merged);
    const last=missing===quizSteps.length&&next===-1;
    if (last && key === "equipmentTier") {
      // The field sits above the cards. Whatever is in it at the moment of the
      // tap is what we send (read off the input, so autofill counts too).
      const typedEmail = weekEmailRef.current?.value ?? weekEmail;
      const body = planPathCaptureBody({
        email: typedEmail,
        handoffId: snapId,
        timeTier: typeof merged.timeTier === "string" ? merged.timeTier : null,
        equipmentTier: value,
        eventId: newLeadEventId(),
        trainingStatus: merged.trainingStatus,
      });
      if (
        body &&
        showPlanPathEmailField({
          source: searchParams.get("source"),
          emailAlreadySaved,
        })
      ) {
        sendPlanPathCapture(body);
        // Back from the name screen re-shows equipment; never send this twice.
        setEmailAlreadySaved(true);
      }
    }
    if (last && !merged.name) setOnNameStep(true);
    else if (last) beginReveal();
    else setQuizIndex(next<0?missing:next);
  };
  function back(){
    if(onNameStep){setOnNameStep(false);setQuizIndex(quizSteps.length-1);}
    else setQuizIndex(i=>Math.max(0,i-(i===3&&automaticAge&&known.ageBand?2:1)));
  }
  async function ask(){
    if(!text.trim()||busy)return;
    wait(true);
    const messages:ChatMsg[]=[...history,{role:"user",text:text.trim()}];
    try{
      const response=await fetch("/api/onboard",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({history:messages.slice(-30),known}),signal:AbortSignal.timeout(28000)});
      if(!response.ok)throw Error();
      const data=await response.json();
      const merged={...known,...data.profile};
      for(const answered of newlyAnsweredOnboardingQuestions(known,merged))
        fireFunnelEvent(answered.event,{question:answered.question});
      setKnown(merged);type("");
      const open=firstUnansweredIndex(STEPS,merged);
      setQuizIndex(Math.min(open,STEPS.length-1));
      setOnNameStep(open===STEPS.length&&!merged.name);
      log([...messages,{role:"coach",text:data.reply}]);
      if (data.complete) beginReveal();
      else if(data.source==="fallback")setMode("quiz");
    }catch{setMode("quiz");}
    finally{wait(false);}
  }
  const router=useRouter();
  const {user,profile,comp,loading,error:profileError,refresh,mode:paywall}=useAuth();
  const profileReady=!loading&&!profileError;
  const [authSheet,setAuthSheet]=useState(false);
  const [pendingPlan,setPendingPlan]=useState<StoredCheckoutPlan|null>(null);
  const [otherPlansOpen,setOtherPlansOpen]=useState(false);
  const [phase,setPhase]=useState<"idle"|"checkout"|"leaving">("idle");
  const [authMode,setAuthMode]=useState<"signup"|"login">("signup");
  const [authBusy,setAuthBusy]=useState(false);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [checkoutError,setCheckoutError]=useState("");
  const [authResult,setAuthResult]=useState<{uid:string;method:"email"|"google";isNew:boolean}|null>(null);
  const stayForCheckout=useRef(false);
  const resolvedAuth=useRef(false);
  const snapshotScore=coerceSnapshotScore(remote ? remote.score : snapshotScoreFromStorage(backup));
  const authenticate=async(method:"email"|"google")=>{
    if(authBusy)return;
    if(method==="email"&&password.length<6){setError("Use at least 6 characters.");return;}
    setError("");setAuthBusy(true);
    try{
      const {auth}=localFirebase();
      const credential=method==="google"?await signInWithPopup(auth,new GoogleAuthProvider()):
        authMode==="signup"?await createUserWithEmailAndPassword(auth,email.trim(),password):
          await signInWithEmailAndPassword(auth,email.trim(),password);
      setPassword("");
      setAuthResult({uid:credential.user.uid,method,isNew:getAdditionalUserInfo(credential)?.isNewUser??(method==="email"&&authMode==="signup")});
    }catch(err){
      setAuthBusy(false);
      if((err as {code?:string}).code==="auth/email-already-in-use"){
        setAuthMode("login");
        setError("You already have an account. Sign in to keep your plan.");
      }else setError("Couldn’t sign in. Check your details or try again.");
    }
  };
  function closeAuthSheet(){
    if(authBusy||phase!=="idle")return;
    setAuthSheet(false);setError("");setPassword("");
    fireFunnelEvent("reveal_auth_abandon",{start_level:startLevelForReveal(known)});
  }
  useEffect(()=>{
    if (complete) fireFunnelEvent("reveal_viewed",{start_level:startLevelForReveal(known)});
  },[complete,known]);
  const persistProfile=async()=>{
    if(!user||localFirebase().auth.currentUser?.uid!==user.uid)throw Error("Account changed");
    if(profile?.primaryGoal)return;
    const programStartDate=profile?.programStartDate??new Date().toISOString();
    const patch:Partial<UserProfile>={
      ...known,programStartDate,mealPreference:profile?.mealPreference??"moderate",
      schedule:profile?.schedule??"standard",skillTier:profile?.skillTier??"foundation",
      interventionLevel:profile?.interventionLevel??0,
      weightUnit:profile?.weightUnit??defaultUnitForLocale(navigator.language),
      onRamp:profile?.onRamp??isOnRamp({...known,programStartDate})
    };
    await patchProfile(localFirebase().db,user.uid,patch);
  };
  const finish = async (planOverride?: StoredCheckoutPlan) => {
    if (!user || !profileReady || stayForCheckout.current || phase !== "idle" || localFirebase().auth.currentUser?.uid!==user.uid) return;
    const override = parseCheckoutPlan(planOverride ?? null);
    stayForCheckout.current = true;
    setCheckoutError("");
    const { plan } = override ? { plan: override } : planForReveal(chosenPlan);
    if (override) writeStoredCheckoutPlan(override);
    if (comp) {
      setPhase("leaving");
      try {
        await persistProfile();
        router.push("/dashboard");
      } catch {
        stayForCheckout.current=false;
        setCheckoutError("Couldn't save your answers. Try again.");
        setPhase("idle");
      }
      return;
    }
    setPhase("checkout");
    let idToken: string;
    try {
      idToken = await user.getIdToken();
    } catch {
      stayForCheckout.current=false;
      setCheckoutError("Couldn't start checkout. Try again.");
      setPhase("idle");
      return;
    }
    // Profile save and the Stripe session overlap. Redirect waits for both.
    const outcome = await runRevealCheckout({
      plan,
      email: user.email,
      idToken,
      persist: persistProfile,
      post: async (body) => {
        try {
          const res = await fetch("/api/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...body, ...checkoutFunnelFields() }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.url) return { ok: false, error: data.error };
          return { ok: true, url: data.url };
        } catch {
          return null;
        }
      },
    });
    if (!outcome.ok) {
      stayForCheckout.current=false;
      setCheckoutError(outcome.error);
      setPhase("idle");
      return;
    }
    fireFunnelEvent("checkout_started", { plan, start_level: startLevelForReveal(known) }, { dedupe: plan });
    // Mid-funnel only. StartTrial and Purchase wait until Stripe confirms.
    trackMetaEvent("InitiateCheckout", { content_name: plan });
    if(localFirebase().auth.currentUser?.uid===user.uid)window.location.href = outcome.url;
  };

  // ---------- AUTH SCREEN ----------
  // Reveal auth is a sheet (RevealAuthSheet), not a page in front of the questions.
  const afterAuth=useEffectEvent(async function continueAfterAuth() {
    if (!authSheet || !authResult || !user || user.uid!==authResult.uid || !profileReady || resolvedAuth.current) return;
    resolvedAuth.current = true;
    const planOverride = pendingPlan ?? undefined;
      stitchFunnelAnonToUid(user.uid);
      if (authResult.isNew) {
        fireFunnelEvent("account_created", { method: authResult.method, start_level: startLevelForReveal(known) }, { uid: user.uid });
      }
      const entitled = hasAccess({mode:paywall,
        subscriptionStatus: profile?.subscriptionStatus,
        trialEndsAt: profile?.trialEndsAt,
        creationTime: user.metadata?.creationTime,
      });
      // Active trial, pass, or subscription: dashboard, profile untouched.
      if (entitled) {
        router.push("/dashboard");
        return;
      }
      setAuthSheet(false);
      await finish(planOverride);
      setAuthBusy(false);
  });
  useEffect(()=>{
    if(!authSheet||!authResult||!user||!profileReady)return;
    return onAuthStateChanged(localFirebase().auth,current=>{
      if(current?.uid===authResult.uid)void afterAuth();
    });
  },[authSheet,authResult,user,profileReady]);
  if(profileError&&user)return <main className="shell"><button className="secondary" onClick={refresh}>Retry profile</button></main>;
  if(user&&(!authBusy&&user.uid!==authResult?.uid))return <main className="shell"><Link href="/dashboard">Open your program</Link></main>;
  if(authResult&&!user)return <main className="shell"><Link href="/">Sign in again</Link></main>;
  // ---------- PLAN REVEAL (shared finish for both paths) ----------
  if (complete) {
    const { plan, explicit } = planForReveal(chosenPlan);
    const cta = revealCta(plan);
    const terms = !explicit && plan === "monthly" ? unchosenPlanTerms() : cta.terms;
    return (
      <div className="min-h-screen flex flex-col items-center px-4 py-8 reveal-screen">
        <div className="w-full max-w-lg min-w-0 flex flex-col text-left" style={{ minHeight: "calc(100vh - 4rem)" }}>
          {/* overflow-y:auto computes overflow-x to auto. A few px of spill
              (progress columns, or padding on the scrollport) then draws a
              horizontal bar on the bottom edge, under the Week 0 line. */}
          <div className="min-w-0 flex-1 overflow-x-clip overflow-y-auto">
            <div className="pr-1">
              <PlanReveal known={known} snapshotScore={snapshotScore} />
            </div>
          </div>
          {/* Campaign A walk (2026-10-07), fix 2: on a 375 x 812 phone the
              button sat at ~1,233 px of a 1,389 px page. It now stays pinned
              to the bottom of the screen while the plan scrolls under it. */}
          <div
            className="sticky bottom-0 z-10 pt-4 text-left"
            data-reveal-cta="sticky"
            hidden={authSheet}
            style={{
              background: "linear-gradient(to bottom, rgba(7,46,28,0) 0, var(--sfy-green-deep) 16px)",
              paddingBottom: "max(12px, env(safe-area-inset-bottom))",
            }}
          >
            <button
              onClick={() => {
                if (phase !== "idle") return;
                if (!user) {
                  setPendingPlan(null);
                  setAuthSheet(true);
                  fireFunnelEvent("reveal_auth_open", { start_level: startLevelForReveal(known) });
                  return;
                }
                if (!comp && hasAccess({ mode:paywall,
                  subscriptionStatus: profile?.subscriptionStatus,
                  trialEndsAt: profile?.trialEndsAt,
                  creationTime: user.metadata?.creationTime,
                })) {
                  router.push("/dashboard");
                  return;
                }
                void finish();
              }}
              disabled={phase !== "idle"}
              className="btn-gold w-full text-lg"
            >
              {phase === "checkout" ? "Starting…" : cta.label}
            </button>
            {terms && (
              <p className="text-sm mt-3" style={{ lineHeight: 1.5 }}>
                {terms}
              </p>
            )}
            {/* Inside the bar: below it, a failed checkout was off screen. */}
            {checkoutError && (
              <p className="text-sm mt-2" style={{ color: "var(--sfy-red)" }}>{checkoutError}</p>
            )}
          </div>
          <div className="text-left">
            {!explicit && !comp && (
              <div className="text-sm mt-3">
                <button
                  type="button"
                  onClick={() => setOtherPlansOpen((open) => !open)}
                  disabled={phase !== "idle"}
                  className="underline"
                  style={quietLinkStyle(0.7)}
                >
                  Other plans
                </button>
                {otherPlansOpen && (
                  <div className="mt-1 flex flex-col items-start">
                    {otherPlanChoices().map((choice) => (
                      <button
                        key={choice.plan}
                        type="button"
                        disabled={phase !== "idle"}
                        onClick={() => {
                          if (!user) {
                            setPendingPlan(choice.plan);
                            setAuthSheet(true);
                            fireFunnelEvent("reveal_auth_open", { start_level: startLevelForReveal(known) });
                            return;
                          }
                          void finish(choice.plan);
                        }}
                        className="underline"
                        style={quietLinkStyle(0.85)}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {authSheet && (
          <RevealAuthSheet
            mode={authMode}
            plan={pendingPlan??plan}
            email={email}
            password={password}
            error={error}
            busy={authBusy}
            offer={revealAuthOffer(pendingPlan??plan)}
            onEmail={setEmail}
            onPassword={setPassword}
            onMode={setAuthMode}
            onGoogle={() => void authenticate("google")}
            onSubmit={() => void authenticate("email")}
            onClose={closeAuthSheet}
          />
        )}
      </div>
    );
  }

  // ---------- PLAN PAUSE (after the last answer, before the reveal) ----------
  if (building && !complete) {
    return (
      <div className="min-h-screen flex flex-col items-center px-4 py-8">
        <div className="w-full max-w-lg text-left" aria-live="polite">
          <h2 className="text-2xl font-extrabold mb-4">{BUILDING_HEADLINE}</h2>
          <div
            className="mb-4 h-1.5 rounded-full overflow-hidden"
            style={{ background: "rgba(255,255,255,0.08)" }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={BUILDING_HEADLINE}
            data-reveal-build="bar"
          >
            <div
              className="reveal-build-bar h-full rounded-full"
              style={{
                width: "100%",
                background: "var(--sfy-lime)",
                transformOrigin: "left center",
                animation: `reveal-build ${PLAN_BUILD_PAUSE_MS}ms linear forwards`,
              }}
            />
          </div>
          <LivePlanCard known={known} />
        </div>
      </div>
    );
  }
  // ---------- QUIZ (fast path) ----------
  if(mode==="quiz"){
    if (showIntro) {
      return <main className="shell space-y-5" data-onboarding="intro">
        <p className="brand">SFY<span>COACH</span></p>
        <h1>{ONBOARDING_INTRO.headline}</h1>
        <p>{ONBOARDING_INTRO.howLong}</p><strong>{introOfferLine(chosenPlan)}</strong>
        <button className="btn-primary w-full" onClick={()=>setShowIntro(false)}>{ONBOARDING_INTRO.button}</button>
        <p className="muted">{introProofLine()}</p>
        <Link href="/onboarding?login=true">Sign in</Link>
      </main>;
    }
    // Six questions, one total.
    const counter=quizStepCounter({ quizIndex, questionCount: quizSteps.length });
    const choiceStep=quizSteps[quizIndex];
    return <main className="shell space-y-4">
      <div className="flex justify-between items-center">
        <span className="eyebrow">{onNameStep ? NAME_STEP_LABEL : `${counter.step} of ${counter.total}`}</span>
        {(onNameStep||quizIndex>0)&&<button className="secondary" onClick={back}>Back</button>}
      </div>
      <div className="h-1 rounded bg-white/10"><div className="h-full rounded bg-lime-300" style={{width:`${(counter.step / counter.total) * 100}%`}}/></div>
      {onNameStep&&<form className="space-y-4" onSubmit={e=>{e.preventDefault();submitName();}}>
        <h1>What should we call you?</h1>
        <label>First name<input autoComplete="given-name" maxLength={40} value={nameInput} onChange={e=>setName(e.target.value)}/></label>
        <button className="btn-primary w-full" disabled={!nameInput.trim()}>See my plan</button>
      </form>}
      {/* choice steps */}
      {!onNameStep&&<>
        {paidLink && quizIndex === 0 ? (
          <p data-onboarding="q1-line">{introQ1Line(chosenPlan)}</p>
        ) : (
          choiceStep.subtitle && <p>{choiceStep.subtitle}</p>
        )}
        {snapshotAgeBand&&choiceStep.key!=="ageBand"&&<p data-prefilled="age" className="muted">
          {ageChoiceLabel(known.ageBand)}{snapshotAgeBand===known.ageBand?" · from your Snapshot":""}
          <button type="button" className="underline ml-3" onClick={()=>setQuizIndex(2)}>Change age</button>
        </p>}
        <LivePlanCard known={known}/>
        <h1>{choiceStep.title}</h1>
        <p className="muted">{choiceStep.why}</p>
              {
                choiceStep.key === "equipmentTier" &&
                showPlanPathEmailField({
                  source: searchParams.get("source"),
                  emailAlreadySaved,
                }) && (
                  <div className="mb-5">
                    <label htmlFor="plan-week-email" className="text-sm font-bold block mb-2">
                      {PLAN_PATH_EMAIL.label}
                    </label>
                    <input
                      id="plan-week-email"
                      ref={weekEmailRef}
                      className="input-light"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder={PLAN_PATH_EMAIL.placeholder}
                      value={weekEmail}
                      onChange={(e) => {
                        setWeekEmail(e.target.value);
                        if (weekEmailLooksOff && !planPathEmailLooksOff(e.target.value)) setWeekEmailLooksOff(false);
                      }}
                      onBlur={(e) => setWeekEmailLooksOff(planPathEmailLooksOff(e.target.value))}
                      enterKeyHint="done"
                      onKeyDown={(e) => {
                        // Enter/Go only puts the keyboard away. Nothing here submits
                        // or advances; a card tap is the only way forward.
                        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        e.currentTarget.blur();
                      }}
                      aria-describedby="plan-week-email-help"
                    />
                    {/* The note swaps into the helper line, and the line always holds
                        two rows, so the cards never move when it appears. A card
                        press blurs the field first; a shift there made taps miss. */}
                    <p
                      id="plan-week-email-help"
                      className={weekEmailLooksOff ? "text-xs mt-2" : "text-xs opacity-65 mt-2"}
                      aria-live="polite"
                      style={{
                        lineHeight: 1.45,
                        minHeight: "2.9em",
                        color: weekEmailLooksOff ? "var(--sfy-gold)" : undefined,
                      }}
                    >
                      {weekEmailLooksOff ? PLAN_PATH_EMAIL.checkAddress : PLAN_PATH_EMAIL.helper}
                    </p>
                  </div>
                )}
              {choiceStep.key === "ageBand" && snapshotAgeBand && known.ageBand === snapshotAgeBand && (
                <p className="text-sm mb-3" style={{ opacity: 0.75 }}>
                  From your Snapshot. Tap to keep it or change it.
                </p>
              )}
        <div className="grid gap-2">
          {choiceStep.choices.map(choice=><button className="card text-left" key={choice.value}
            aria-pressed={known[choiceStep.key]===choice.value} onClick={()=>pick(choiceStep.key,choice.value)}>
            <strong>{choice.label}</strong>
            {choice.hint&&<span className="block muted">{choice.hint}</span>}
          </button>)}
        </div>
        <button className="secondary" onClick={()=>setMode("chat")}>Ask the coach</button>
      </>}
    </main>;
  }
  // ---------- CHAT (default) ----------
  return <main className="shell space-y-4">
    <h1>Talk with Spotter</h1>
    <p>Tell me what you’d like to work on and how you train now.</p>
    {history.map((m,i)=><p className="card" key={i}><strong>{m.role==="user"?"You":"Spotter"}</strong> {m.text}</p>)}
    <form onSubmit={e=>{e.preventDefault();void ask();}}>
      <label>Your answer<textarea className="input w-full" rows={3} value={text} maxLength={1200} disabled={busy} onChange={e=>type(e.target.value)}/></label>
      <button className="btn-primary w-full" disabled={busy||!text.trim()}>{busy?"Thinking…":"Send"}</button>
    </form>
    <button className="secondary" disabled={busy} onClick={()=>setMode("quiz")}>Continue with questions</button>
  </main>;
}
function quietLinkStyle(opacity: number): CSSProperties {
  return {
    opacity,
    background: "none",
    border: 0,
    padding: 0,
    minHeight: 44,
    minWidth: 44,
    display: "inline-flex",
    alignItems: "center",
    cursor: "pointer",
  };
}
function RevealAuthSheet(props: {
  mode: "signup" | "login";
  plan: StoredCheckoutPlan;
  email: string;
  password: string;
  error: string;
  busy: boolean;
  offer: string;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
  onMode: (mode: "signup" | "login") => void;
  onGoogle: () => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const emailRef = useRef<HTMLInputElement>(null);
  const focusEmail = useRef(false);
  // Signup starts collapsed. Login shows the fields: returning members use email.
  const [openedInSignup, setOpenedInSignup] = useState(false);
  const emailOpen = props.mode === "login" || openedInSignup;

  useEffect(() => {
    if (!emailOpen || !focusEmail.current) return;
    focusEmail.current = false;
    emailRef.current?.focus();
  }, [emailOpen]);

  const openEmail = () => {
    focusEmail.current = true;
    setOpenedInSignup(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4"
      style={{ background: "rgba(6,36,23,0.72)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-plan-title"
      data-auth-sheet="save-plan"
    >
      <div
        className="max-w-lg w-full mb-4 sm:mb-0 max-h-[94dvh] overflow-y-auto"
        data-auth-surface="solid"
        style={{
          background: "var(--sfy-green)",
          borderRadius: "1.1rem",
          padding: "1.5rem",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow: "0 8px 28px rgba(0, 0, 0, 0.18)",
          backdropFilter: "none",
          WebkitBackdropFilter: "none",
        }}
      >
        <button type="button" onClick={props.onClose} disabled={props.busy} className="text-sm opacity-60 hover:opacity-100 mb-3">
          ← Back
        </button>
        <h2 id="save-plan-title" className="text-2xl font-bold mb-4">{revealAuthTitle(props.mode, props.plan)}</h2>
        <div className="space-y-4">
          <button type="button" onClick={props.onGoogle} className="btn-primary w-full" disabled={props.busy}>
            Continue with Google
          </button>
          {!emailOpen&&props.error&&<p role="alert">{props.error}</p>}
          {emailOpen ? (
            <>
              <div className="text-center text-sm opacity-50">or</div>
              <input
                ref={emailRef}
                id="reveal-auth-email"
                type="email"
                aria-label="Email" placeholder="Email"
                value={props.email}
                onChange={(e) => props.onEmail(e.target.value)}
                className="input"
                autoComplete="email"
              />
              <input
                id="reveal-auth-password"
                type="password"
                aria-label="Password" placeholder="Password"
                value={props.password}
                onChange={(e) => props.onPassword(e.target.value)}
                className="input"
                autoComplete={props.mode === "signup" ? "new-password" : "current-password"}
                onKeyDown={(e) => {
                  if (e.key === "Enter") props.onSubmit();
                }}
              />
              {props.error && <p className="text-sm" style={{ color: "var(--sfy-red)" }}>{props.error}</p>}
              <button type="button" onClick={props.onSubmit} className="btn-gold w-full" disabled={props.busy}>
                {props.busy ? "One moment…" : props.mode === "signup" ? "Continue" : "Sign in"}
              </button>
              {props.mode === "signup" && (
                <>
                  <p className="text-sm" style={{ lineHeight: 1.5 }}>{props.offer}</p>
                  <p className="text-sm" style={{ lineHeight: 1.5, color: "var(--sfy-muted)" }} data-auth-next="step">
                    {revealAuthNext(props.plan)}
                  </p>
                </>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={openEmail}
              className="text-sm opacity-60 hover:opacity-100 w-full text-center"
              disabled={props.busy}
              data-auth-email="closed"
            >
              Use email instead
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (props.mode === "login") setOpenedInSignup(false);
              props.onMode(props.mode === "signup" ? "login" : "signup");
            }}
            className="text-sm opacity-60 hover:opacity-100 w-full text-center"
            disabled={props.busy}
          >
            {props.mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
          </button>
        </div>
      </div>
    </div>
  );
}
