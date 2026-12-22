"use client";
import {useState,useEffect,useSyncExternalStore} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Suspense} from "react";
import {useAuth} from "@/lib/auth-context";
import {SignIn} from "@/components/MemberShell";
import {REVEAL_COPY} from "@/lib/revealPolish";
import {NAME_STEP_LABEL,quizStepCounter} from "@/lib/onboardingSteps";
import {introProofLine,introOfferLine,introQ1Line,ONBOARDING_INTRO,isPaidLinkPlan,showOnboardingIntro} from "@/lib/onboardingIntro";
import {resolveChosenPlan} from "@/lib/checkoutPlan";
import {guestProgressFromQuiz,readGuestOnboarding,resumeQuizPosition,writeGuestOnboarding,
  type GuestAnswers} from "@/lib/guestOnboarding";
import {firstUnansweredIndex,isSnapshotHandoffId,profileFromSnapshotAge,snapshotAgeFromStorage,SNAPSHOT_STORAGE_KEY} from "@/lib/snapshotCarry";
import {fireFunnelEvent,newlyAnsweredOnboardingQuestions} from "@/lib/funnelEvents";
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
  if(!ready||loading)return <main className="shell">Opening your plan…</main>;
  const isLogin=params.get("login")==="true";
  if(isLogin&&!user)return <SignIn/>;
  if(user)return <main className="shell"><Link className="btn-primary" href="/dashboard">Open your program</Link></main>;
  return <Quiz key={params.toString()}/>;
}

function Quiz(){
  const searchParams=useSearchParams();
  const snapId=searchParams.get("snap");
  const snapshotArrival=searchParams.get("source")==="snapshot"||searchParams.get("from")==="snapshot"||isSnapshotHandoffId(snapId);
  const queryPlan = resolveChosenPlan(searchParams.toString(), null);
  const chosenPlan = queryPlan;
  const paidLink = isPaidLinkPlan(queryPlan);
  const quizSteps=STEPS;
  const [saved]=useState(()=>readGuestOnboarding(storage()));
  const [seed]=useState(()=>{
    if(snapshotArrival)try{return profileFromSnapshotAge(snapshotAgeFromStorage(storage()?.getItem(SNAPSHOT_STORAGE_KEY)));}catch{}
    return {};
  });
  const [known,setKnown]=useState<GuestAnswers&{name?:string}>(()=>({
    ...seed,...saved?.answers,...(saved?.name&&!saved.needName?{name:saved.name}:{})
  }));
  const resume=saved?resumeQuizPosition(saved):{quizIndex:0,onNameStep:false};
  const [quizIndex,setQuizIndex]=useState(resume.quizIndex);
  const [onNameStep,setOnNameStep]=useState(resume.onNameStep);
  const [nameInput,setName]=useState(saved?.name??"");
  const [complete,finish]=useState(!!saved?.complete&&!!saved.name&&firstUnansweredIndex(STEPS,known)===STEPS.length);
  const [showIntro,setShowIntro]=useState(()=>saved?
    showOnboardingIntro({answeredCount:Object.keys(saved.answers).length,complete,snapshotArrival,paidLink}):
    showOnboardingIntro({answeredCount:0,complete:false,snapshotArrival,paidLink}));
  const [mode,setMode]=useState<"chat"|"quiz">("quiz");
  const [history,log]=useState<ChatMsg[]>([]);
  const [text,type]=useState("");
  const [busy,wait]=useState(false);
  useEffect(()=>{
    writeGuestOnboarding(guestProgressFromQuiz({answers:known,name:known.name||nameInput,
      needName:!known.name,step:onNameStep?-1:quizIndex,complete}),storage());
  },[known,nameInput,onNameStep,quizIndex,complete]);
  const beginReveal=()=>finish(true);
  const submitName = () => {
    const name=nameInput.trim();
    if(!name)return;
    setKnown({...known,name});
    setOnNameStep(false);
    beginReveal();
  };
  const pick = (key:ChoiceStep["key"],value:string)=>{
    const merged={...known,[key]:value};
    for(const answered of newlyAnsweredOnboardingQuestions(known,merged))
      fireFunnelEvent(answered.event,{question:answered.question});
    setKnown(merged);
    const next=quizSteps.findIndex((s,i)=>i>quizIndex&&!(s.key==="ageBand"&&snapshotArrival&&merged.ageBand));
    const missing=firstUnansweredIndex(quizSteps,merged);
    const last=missing===quizSteps.length&&next===-1;
    if (last && !merged.name) setOnNameStep(true);
    else if(last)beginReveal();
    else setQuizIndex(next<0?missing:next);
  };
  function back(){
    if(onNameStep){setOnNameStep(false);setQuizIndex(quizSteps.length-1);}
    else setQuizIndex(i=>Math.max(0,i-(i===3&&snapshotArrival&&known.ageBand?2:1)));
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
      if(data.complete)beginReveal();
      else if(data.source==="fallback")setMode("quiz");
    }catch{setMode("quiz");}
    finally{wait(false);}
  }
  if(complete)return <main className="shell space-y-4">
    <h1>Your answers, {known.name}</h1>
    {STEPS.map(s=><p key={s.key}>{s.title}<br/><strong>{s.choices.find(c=>c.value===known[s.key])?.label}</strong></p>)}
    <button className="secondary" onClick={()=>{finish(false);setMode("quiz");setQuizIndex(0);}}>Review answers</button>
  </main>;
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
        {snapshotArrival&&known.ageBand&&quizIndex===0&&<p className="muted">Age from Snapshot · {ageChoiceLabel(known.ageBand)}</p>}
        <h1>{choiceStep.title}</h1>
        <p className="muted">{choiceStep.why}</p>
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