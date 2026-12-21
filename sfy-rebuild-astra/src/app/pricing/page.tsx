import Link from "next/link";
import SubscribeButton from "@/components/SubscribeButton";
import { PRICING } from "@/lib/site";

export default async function Pricing({searchParams}:{searchParams:Promise<{canceled?:string}>}){
  const {canceled}=await searchParams;
  return <main className="shell">
    <Link className="muted" href="/">← Home</Link>
    <h1>Choose your plan</h1>
    {canceled==="1" && <p role="status">Checkout canceled. You can choose a plan again below.</p>}
    <p>Derek&apos;s program, adjusted every day</p>
    <p className="muted">Your first subscription includes {PRICING.trialDays} days free with a card. Cancel anytime. Returning subscribers pay at checkout.</p>
    <section className="card program">
      <h2>Monthly</h2><p className="text-2xl font-bold">${PRICING.monthly} / month</p>
      <SubscribeButton plan="monthly" variant="primary"/>
    </section>
    <section className="card program">
      <h2>Annual</h2><p className="text-2xl font-bold">${PRICING.annual} / year</p>
      <SubscribeButton plan="annual" variant="ghost"/>
    </section>
    <section className="card program">
      <h2>22-week pass</h2><p className="text-2xl font-bold">${PRICING.pass} once</p>
      <p>The full 22 weeks, daily adjustments, Week 22 retest. One payment.</p>
      <SubscribeButton plan="pass" variant="ghost"/>
    </section>
  </main>;
}
