import {it,expect,vi} from "vitest";
import {lookupProduct} from "@/server/barcode";
import {prependMeal,barcodeMeal,productMeal,buildChecklist,historyOf,mealAnalysis,mealContext,saveMeals} from "@/lib/meal";
import {foodVoice} from "@/lib/foodVoice";
import {coachMeal,weekNote,imageError,nutritionRequest} from "@/server/meal";
import type { UserProfile } from "@/lib/profile";

const profile={primaryGoal:"performance"} as UserProfile;
const meal=barcodeMeal("00000017")!;
const log=[0,1,2].map(i=>({...meal,at:new Date(Date.now()-i*86400000).toISOString(),thumb:"data:image/jpeg;base64,AAAA"}));

it("mealFallback retries bad photos, rejects malformed requests and handles missing providers",async()=>{
  expect(imageError("","image/jpeg")).toBe(400);
  expect(imageError("AAAA","image/svg+xml")).toBe(415);
  expect(imageError("a".repeat(5000001),"image/jpeg")).toBe(413);
  expect(imageError("AAAA","image/jpeg")).toBe(0);
  const generate=vi.fn(async()=>JSON.stringify({...meal,coachTip:"Get 45g of protein."}));
  const fallback=await coachMeal(profile,log,generate);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(fallback.source).toBe("fallback");
  expect(mealAnalysis(fallback.analysis)).toEqual(fallback.analysis);
  expect(await coachMeal(profile,log)).toEqual(fallback);
  expect((await coachMeal(profile,log,async()=>JSON.stringify(meal))).analysis).toEqual(meal);
  for(const key of ["meal","nutrition-week"] as const)
    expect((await nutritionRequest(new Request("http://localhost/api/"+key),key)).status).toBe(401);
});

it("barcodeDenied offers manual lookup without trusting unknown codes or numeric product names",()=>{
  expect(barcodeMeal("https://example.test")).toBeNull();
  expect(barcodeMeal("00000000")).toBeNull();
  expect(meal.proteinFeel).toBe("hearty");
  expect(barcodeMeal("00000024")?.proteinFeel).toBe("solid");
  expect(productMeal({product_name:"30 g bar"}).meal).toBe("Scanned item");
  expect(productMeal({}).proteinFeel).toBe("light");
});

it("noNumericTargets checks each field, including weekly notes",async()=>{
  for(const phrase of ["35 g","1500 calories","protein target 45","100 kcal","30% carbs","AI","20 grams","400cal"]){
    expect(foodVoice(phrase)).toBe(false);
    for(const key of ["meal","coachTip","plantStrength","observations"])
      expect(mealAnalysis({...meal,[key]:key==="observations"?[phrase]:phrase})).toBeNull();
  }
  const good="You added beans to several plates this week.";
  const generate=vi.fn(async()=>JSON.stringify({note:good}));
  expect(await weekNote(profile,log.slice(0,2),generate)).toBeNull();
  expect(generate).not.toHaveBeenCalled();
  expect(await weekNote(profile,log,generate)).toBe(good);
  expect(await weekNote(profile,log,async()=>JSON.stringify({note:"Eat 25g more protein."}))).toBeNull();
});

it("nutritionReload keeps legacy days, strips thumbnails from prompts and retries quota failures",()=>{
  expect(buildChecklist({}).at(-1)?.key).toBe("walk");
  expect(buildChecklist(profile).at(-1)?.key).toBe("protein");
  expect(buildChecklist({primaryGoal:"fat_loss"}).at(-1)?.key).toBe("half");
  expect(historyOf([null,{},...log])).toEqual(log);
  expect(mealContext(log)[0]).not.toHaveProperty("thumb");
  const setItem=vi.fn().mockImplementationOnce(()=>{throw Error();});
  saveMeals({setItem},"u",Array(15).fill(log[0]));
  expect(setItem.mock.calls[1][0]).toBe("sfy_meals_u");
  const saved=historyOf(JSON.parse(setItem.mock.calls[1][1]));
  expect(saved).toHaveLength(12);
  expect(saved[0].thumb).toBe("");
});

it("keeps legacy entries intact without displaying old numeric targets",()=>{
  const legacy={...log[0],coachTip:"20g of protein"};
  const setItem=vi.fn();
  prependMeal({getItem:()=>JSON.stringify([legacy]),setItem},"u",log[1]);
  const raw=JSON.parse(setItem.mock.calls[0][1]);
  expect(raw[1]).toEqual(legacy);
  expect(historyOf(raw)).toEqual([log[1]]);
});
it("uses only local product endpoints and returns qualitative coaching",async()=>{
  const request=vi.fn(async()=>Response.json({status:1,product:{product_name:"Peas",nutriments:{proteins_100g:7}}}));
  await expect(lookupProduct("00000017",{FOOD_EMULATOR_URL:"https://example.org"},request)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  const result=await lookupProduct("00000017",{FOOD_EMULATOR_URL:"http://127.0.0.1:9191"},request);
  expect(request).toHaveBeenCalledWith(expect.stringContaining("/api/v2/product/00000017.json"),expect.objectContaining({redirect:"error"}));
  expect(result?.proteinFeel).toBe("solid");
  expect(JSON.stringify(result)).not.toContain("100g");
});
