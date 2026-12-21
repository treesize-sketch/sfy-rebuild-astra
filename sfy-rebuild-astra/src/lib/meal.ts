import { foodVoice } from "./foodVoice";
import { deviceKeys } from "./deviceKeys";
import type { UserProfile } from "./profile";
export interface MealAnalysis {
  meal: string;
  observations: string[];
  plantStrength: string;
  proteinFeel: "light" | "solid" | "hearty";
  coachTip: string;
}

export function buildChecklist(profile: Partial<UserProfile> | null): { key: string; label: string }[] {
  const items: { key: string; label: string }[] = [
    // NOT "log every meal — even snacks": the screen's own headline promise is
    // "No counting here. No macros, no weighing," and an instruction to record
    // everything you eat is exactly the tracking burden that promise disowns —
    // sitting first in the list, as the highest-friction of the five (beta pass
    // 3, 2026-07-31). Noticing is the Level-0 behaviour; logging is optional.
    { key: "log", label: "Notice what you ate today" },
    { key: "salad", label: "Eat one big salad" },
    { key: "beans", label: "Have a serving of beans, lentils, or tofu" },
    { key: "plants", label: "Add a serving of plants to every meal" },
  ];
  switch (profile?.primaryGoal) {
    case "physique":
    case "performance":
      items.push({ key: "protein", label: "Build two plates around a hearty plant protein" });
      break;
    case "fat_loss":
      items.push({ key: "half", label: "Make half of each plate vegetables" });
      break;
    default: // longevity / balanced
      items.push({ key: "walk", label: "Take a 10-minute walk after one meal" });
  }
  return items;
}

export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Downscale a photo client-side so uploads stay small/fast. Returns base64 (no prefix).
// Also returns a ~200px `thumb` — the ONLY version we persist. Storing the full
// 1024px data URL for 12 meals blew past the ~5 MB origin quota the app shares with
// Youthspan, ladder rungs and checklists, and the failure was silent.
export function fileToScaledBase64(
  file: File,
  maxDim = 1024,
  thumbDim = 200
): Promise<{ base64: string; dataUrl: string; thumb: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("no canvas"));
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);

        // Second, much smaller render for the "Recent meals" grid.
        const tScale = Math.min(1, thumbDim / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * tScale));
        const th = Math.max(1, Math.round(h * tScale));
        const tCanvas = document.createElement("canvas");
        tCanvas.width = tw;
        tCanvas.height = th;
        const tCtx = tCanvas.getContext("2d");
        const thumb = tCtx
          ? (tCtx.drawImage(canvas, 0, 0, tw, th), tCanvas.toDataURL("image/jpeg", 0.6))
          : "";

        resolve({ base64: dataUrl.split(",")[1], dataUrl, thumb });
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}


export type LoggedMeal = MealAnalysis & {at:string;thumb:string};
export function mealAnalysis(raw:unknown):MealAnalysis|null {
  if(!raw || typeof raw!=="object") return null;
  const {meal,observations,plantStrength,proteinFeel,coachTip}=raw as MealAnalysis;
  if(!foodVoice(meal) || !foodVoice(plantStrength) || !foodVoice(coachTip)
    || !Array.isArray(observations) || !observations.length || !observations.every(foodVoice)
    || !["light","solid","hearty"].includes(proteinFeel)) return null;
  return {meal,observations,plantStrength,proteinFeel,coachTip};
}

export function historyOf(raw:unknown):LoggedMeal[]{
  if(!Array.isArray(raw)) return [];
  return raw.slice(0,12).flatMap(row=>{
    const a=mealAnalysis(row);
    if(!a || typeof row.at!=="string" || !Number.isFinite(Date.parse(row.at))) return [];
    return [{...a,at:row.at,thumb:typeof row.thumb==="string" && /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(row.thumb) ? row.thumb : ""}];
  });
}

export function readMeals(uid:string){
  try{return historyOf(JSON.parse(localStorage.getItem(deviceKeys.meals(uid))??"[]"));}
  catch{return [];}
}

export function mealContext(log:LoggedMeal[]){
  return log.map(({meal,observations,at,plantStrength,proteinFeel,coachTip})=>({meal,observations,at,plantStrength,proteinFeel,coachTip}));
}

// Apply display filters only at read time. Keep legacy entries and other tab writes.
export function prependMeal(storage:Pick<Storage,"getItem"|"setItem">,uid:string,entry:LoggedMeal){
  const old=JSON.parse(storage.getItem(deviceKeys.meals(uid))??"[]");
  if(!Array.isArray(old))throw Error("Invalid meal history");
  saveMeals(storage,uid,[entry,...old]);
}

export function saveMeals(storage:Pick<Storage,"setItem">,uid:string,log:LoggedMeal[]){
  const key=deviceKeys.meals(uid);
  const meals=log.slice(0,12);
  try {storage.setItem(key,JSON.stringify(meals));}
  catch {storage.setItem(key,JSON.stringify(meals.map(m=>({...m,thumb:""}))));}
}

type Product={product_name?:string;brands?:string;nutriments?:{proteins_100g?:number};ingredients_analysis_tags?:string[]};
export function productMeal(p:Product):MealAnalysis {
  const protein=Number(p.nutriments?.proteins_100g)||0;
  const proteinFeel=protein>=15?"hearty":protein>=7?"solid":"light";
  const tags=Array.isArray(p.ingredients_analysis_tags)?p.ingredients_analysis_tags:[];
  const vegan=tags.includes("en:vegan");
  const brand=String(p.brands??"").split(",")[0].trim();
  return {
    meal:foodVoice(p.product_name)?p.product_name:"Scanned item",
    proteinFeel,plantStrength:vegan?"Plant-based":tags.includes("en:vegetarian")?"Vegetarian":"—",
    observations:[brand,proteinFeel==="light"?"light on protein":proteinFeel+" protein",vegan?"plant-based":""].filter(foodVoice),
    coachTip:proteinFeel==="light"?"Pair it with beans, lentils, or tofu for staying power.":"Solid pick — build the rest of the plate around plants."
  };
}

// The demo catalog mirrors the Open Food Facts response shape. No outgoing scans.
const demo:Record<string,Product>={
  "00000017":{product_name:"Smoked tofu",nutriments:{proteins_100g:16},ingredients_analysis_tags:["en:vegan"]},
  "00000024":{product_name:"Lentil soup",nutriments:{proteins_100g:8},ingredients_analysis_tags:["en:vegan"]}
};
export function barcodeMeal(code:string,catalog=demo){
  if(!/^(?:\d{8}|\d{12,14})$/.test(code) || !catalog[code]) return null;
  return productMeal(catalog[code]);
}
