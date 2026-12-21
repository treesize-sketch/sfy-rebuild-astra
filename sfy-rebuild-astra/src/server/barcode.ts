import { foodEmulator } from "./environment";
import { barcodeMeal,productMeal } from "@/lib/meal";

export async function lookupProduct(code:unknown,env?:Record<string,string>,request=fetch){
  if(typeof code!=="string" || !/^(?:\d{8}|\d{12,14})$/.test(code))return null;
  const base=foodEmulator(env);
  if(!base)return barcodeMeal(code);
  const url=base+"/api/v2/product/"+code+".json?fields=product_name,brands,nutriments,ingredients_analysis_tags";
  const res=await request(url,{redirect:"error",signal:AbortSignal.timeout(6000)});
  if(res.status===404)return null;
  if(!res.ok)throw Error("Lookup unavailable");
  const {status,product}=await res.json();
  return status===1 && product && typeof product==="object"?productMeal(product):null;
}
