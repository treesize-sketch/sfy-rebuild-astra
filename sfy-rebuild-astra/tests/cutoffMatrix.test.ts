import {it,expect} from "vitest";
import {accessMode} from "@/server/environment";
import {hasAccess,SIGNUP_FREE_WEEK_CUTOFF_MS as cutoff} from "@/lib/access";
it("preserves only legacy creation trials at the cutoff and keeps paid access in both modes",()=>{
  for(const value of ["stripe","signup","typo",undefined]){
    const mode=accessMode({NEXT_PUBLIC_PAYWALL_MODE:value});
    expect(mode).toBe(value==="stripe"?"stripe":"signup");
    for(const offset of [-1,0,1]){
      const input={mode,now:cutoff+50,creationTime:new Date(cutoff+offset).toISOString()};
      expect(hasAccess(input)).toBe(mode==="signup"&&offset<0);
      expect(hasAccess({...input,subscriptionStatus:"active"})).toBe(true);
      expect(hasAccess({...input,subscriptionStatus:"past_due"})).toBe(true);
    }
  }
});
