import type { NextConfig } from "next";
import { assertTestEnvironment } from "./src/server/environment";

assertTestEnvironment(process.env);

const config: NextConfig = {
  outputFileTracingExcludes: { "/*": ["./reference/**/*"] },
};
export default config;
