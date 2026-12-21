import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { communityReview } from "@/server/environment";
import MemberShell from "@/components/MemberShell";
import Feed from "./Feed";

export const metadata={robots:{index:false,follow:false}};
export default async function Page(){
  if(!communityReview((await headers()).get("host")))notFound();
  return <MemberShell title="Community review"><Feed/></MemberShell>;
}
