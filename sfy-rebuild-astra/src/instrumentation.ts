import { assertTestEnvironment } from "./server/environment";

// Validate the actual server environment even when build and runtime differ.
export function register() {
  assertTestEnvironment(process.env);
}
