import { localAdmin } from "@/server/identity";
export function getAdminAuth(){
  try{return localAdmin().auth;}catch{return null;}
}
export function getAdminDb(){
  try{return localAdmin().db;}catch{return null;}
}
