import { parseSpotterAction,actionConfirmation,actionHref,type SpotterAction } from "./spotterActions";
import { detectRedFlags } from "./adjustPlaybook";
import { foodVoice } from "./foodVoice";

export interface Message {role:"user"|"assistant";content:string}
export interface Conversation {id:string;updatedAt:string;title:string;messages:Message[]}
export function readMessages(raw:unknown):Message[]|null{
  return Array.isArray(raw)&&raw.every(m=>m&&["user","assistant"].includes(m.role)&&typeof m.content==="string")?raw:null;
}
export function nextQuestion(href:string){
  const url=new URL(href);
  const question=url.searchParams.get("q")?.trim();
  if(!question)return null;
  url.searchParams.delete("q");
  return {question,clean:url.pathname+url.search+url.hash};
}
export function checkedAction(name:unknown,raw:unknown):SpotterAction|null{
  if(typeof name!=="string"||!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const args=raw as Record<string,unknown>;
  if(name==="set_nutrition_level" && (typeof args.level!=="number"||
    (args.reason!==undefined&&args.reason!==""&&!foodVoice(args.reason))))return null;
  if(name==="adjust_workout" && (typeof args.mode!=="string"||typeof args.note!=="string"||detectRedFlags(args.note)))return null;
  if(name==="navigate"&&typeof args.screen!=="string")return null;
  if((name==="save_injury"||name==="clear_injury")&&typeof args.region!=="string")return null;
  return parseSpotterAction(name,args);
}
export function chatReply(text:string,action:SpotterAction|null,fromChip:boolean){
  const hidden=action?.name==="navigate"&&(fromChip||action.screen==="chat");
  const href=action&&!hidden?actionHref(action):null;
  const line=action&&!hidden?(action.name==="reset_workout"?"Opening your workout to restore the original session.":actionConfirmation(action)):"";
  return {href,content:[text,line].filter(Boolean).join(" ").trim()||"What would you like to know about your next session?"};
}

export const WELCOME: Message = {
  role: "assistant",
  content:
    "Hey, Spotter here. I can answer anything about your training or food — and I can actually do things: take you to a screen, swap what hurts, or squeeze today's session into the time you've got. What's up?",
};

export function extractTitle(messages: Message[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New conversation";
  const text = firstUser.content.slice(0, 60);
  return text.length < firstUser.content.length ? text + "…" : text;
}

