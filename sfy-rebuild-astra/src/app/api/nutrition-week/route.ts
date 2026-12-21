import { nutritionRequest } from "@/server/meal";
export const maxDuration=60;
export function POST(request:Request){return nutritionRequest(request,"nutrition-week");}
