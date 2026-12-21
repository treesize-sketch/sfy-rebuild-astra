import { auditBuild } from "./isolation.mjs";

auditBuild(".next");

import { readdirSync,readFileSync } from "node:fs";
import { join } from "node:path";

for(const name of readdirSync(".next/static",{recursive:true})){
  if(!/\.(js|map|css)$/.test(name))continue;
  const source=readFileSync(join(".next/static",name),"utf8");
  for(const key of ["COMP_EMAILS","ADMIN_EMAILS","COACHING_EMAILS"]){
    const entries=(process.env[key]??"").split(",").map(s=>s.trim().toLowerCase()).filter(s=>s.includes("@"));
    if(source.includes(key)||entries.some(address=>source.toLowerCase().includes(address)))
      throw Error("Staff list reached a public asset: "+name);
  }
}
