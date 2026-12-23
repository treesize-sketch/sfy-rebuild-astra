import type { NextConfig } from "next";
import { assertTestEnvironment } from "./src/server/environment";

assertTestEnvironment(process.env);

const config: NextConfig = {
  async redirects() { return [{source:"/faqs",destination:"/faq",permanent:true}]; },
  outputFileTracingExcludes: { "/*": ["./reference/**/*"] },
};
export default config;
