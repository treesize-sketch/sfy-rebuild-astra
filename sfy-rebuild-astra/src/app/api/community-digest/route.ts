import { communityRequest } from "@/server/community";
export const maxDuration=60;
export function POST(request:Request){return communityRequest(request,"community-digest");}
