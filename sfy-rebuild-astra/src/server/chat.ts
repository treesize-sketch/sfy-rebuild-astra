import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildSystemPrompt,SPOTTER_TOOLS,type RecentState,type UserProfile } from "@/lib/gemini";
import { type Message,checkedAction } from "@/lib/chat";
import { detectRedFlags,REFER_MESSAGE } from "@/lib/adjustPlaybook";
import { foodVoice } from "@/lib/foodVoice";
import { geminiEmulator } from "./environment";
import { generateChecked,memberVoice,type Generate } from "./gemini";

export function chatProvider(messages:Message[]):Generate|undefined{
  const baseUrl=geminiEmulator();
  if(!baseUrl)return;
  const prior=messages.slice(0,-1);
  const first=prior.findIndex(m=>m.role==="user");
  const history=(first<0?[]:prior.slice(first)).map(m=>({role:m.role==="user"?"user":"model",parts:[{text:m.content}]}));
  return async(prompt,signal)=>{
    const model=new GoogleGenerativeAI("local-fixture").getGenerativeModel({
      model:"gemini-2.5-flash",tools:[{functionDeclarations:SPOTTER_TOOLS}],
      generationConfig:{temperature:0.7,topP:0.9,maxOutputTokens:2048},systemInstruction:prompt
    },{baseUrl});
    const chat=model.startChat({history});
    const {response}=await chat.sendMessage(messages.at(-1)!.content,{signal});
    const call=response.functionCalls()?.[0];
    let text="";
    try{text=response.text();}catch{}
    return JSON.stringify({text,call});
  };
}

export async function coachChat(profile:UserProfile,recent:RecentState,question:string,generate?:Generate){
  if(detectRedFlags(question))return {response:REFER_MESSAGE,action:null};
  const reply=await generateChecked(generate,buildSystemPrompt(profile,recent),raw=>{
    const data=raw as {text?:string;call?:{name:string;args:unknown}};
    const text=data?.text??"";
    if(typeof text!=="string" || (text&&(!memberVoice(text)||!foodVoice(text))))return null;
    const action=data?.call?checkedAction(data.call.name,data.call.args):null;
    if(data?.call&&!action)return null;
    if(action&&!memberVoice(JSON.stringify(action)))return null;
    return text.trim()||action?{response:text.trim(),action}:null;
  },20000);
  return reply??{response:"I couldn’t get a coaching reply just now. Please try again shortly.",action:null,unavailable:true};
}
