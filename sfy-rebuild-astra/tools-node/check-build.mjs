import { auditBuild } from "./isolation.mjs";

auditBuild(".next");

import { readdirSync,readFileSync } from "node:fs";
import { join } from "node:path";

for(const name of readdirSync(".next/static",{recursive:true})){
  if(!/\.(js|map|css)$/.test(name))continue;
  const source=readFileSync(join(".next/static",name),"utf8");
  if(/STRIPE_(SECRET_KEY|(MONTHLY|ANNUAL|22WEEK)_PRICE_ID)/.test(source))
    throw Error("Server checkout configuration reached a public asset: "+name);
  for(const key of ["COMP_EMAILS","ADMIN_EMAILS","COACHING_EMAILS"]){
    const entries=(process.env[key]??"").split(",").map(s=>s.trim().toLowerCase()).filter(s=>s.includes("@"));
    if(source.includes(key)||entries.some(address=>source.toLowerCase().includes(address)))
      throw Error("Staff list reached a public asset: "+name);
  }
}
