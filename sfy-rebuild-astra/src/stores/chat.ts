import { collection,doc,getDocsFromServer,runTransaction,type Firestore } from "firebase/firestore";
import { extractTitle,readMessages,type Conversation,type Message } from "@/lib/chat";

function refs(db:Firestore,uid:string){
  const root=doc(db,"chats",uid);
  return {root,threads:collection(root,"conversations")};
}

export async function resumeChats(db:Firestore,uid:string){
  const {root,threads}=refs(db,uid);
  const legacy=doc(threads,"legacy");
  const before=await getDocsFromServer(threads);
  // A fixed destination and a transaction make concurrent and interrupted handoffs safe.
  await runTransaction(db,async tx=>{
    const source=(await tx.get(root)).data();
    if(!source || !readMessages(source.messages)?.length || (await tx.get(legacy)).exists())return;
    // An interrupted older client may already have copied this transcript to a random ID.
    const original=readMessages(source.messages)!;
    if(before.docs.some(d=>{
      const prior=readMessages(d.data().messages);
      return prior&&original.every((m,i)=>m.role===prior[i]?.role&&m.content===prior[i]?.content);
    }))return;
    tx.set(legacy,{messages:source.messages,title:extractTitle(source.messages),
      updatedAt:typeof source.updatedAt==="string"?source.updatedAt:new Date().toISOString()});
  });
  const snapshot=await getDocsFromServer(threads);
  const result:Conversation[]=[];
  for(const d of snapshot.docs){
    const row=d.data(),messages=readMessages(row.messages);
    if(messages?.length)result.push({id:d.id,messages,title:typeof row.title==="string"?row.title:extractTitle(messages),
      updatedAt:typeof row.updatedAt==="string"?row.updatedAt:""});
  }
  return result.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
}

export async function appendChat(db:Firestore,uid:string,thread:Conversation,message:Message){
  const ref=doc(refs(db,uid).threads,thread.id);
  return runTransaction(db,async tx=>{
    const existing=(await tx.get(ref)).data();
    const history=existing?readMessages(existing.messages):thread.messages;
    if(!history||(!existing&&thread.updatedAt)||history.length!==thread.messages.length||
      history.some((m,i)=>m.role!==thread.messages[i].role||m.content!==thread.messages[i].content))
      throw Error("Conversation changed");
    const messages=[...history,message];
    const update={messages,title:extractTitle(messages),updatedAt:new Date().toISOString()};
    tx.set(ref,update,{merge:true});
    return {...update,id:thread.id};
  });
}
