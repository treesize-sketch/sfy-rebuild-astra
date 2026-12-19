// /welcome?session_id= must not treat a signed-out render as final until
// Firebase has restored persistence. StartTrial is recorded only after
// verify-session, so an early redirect to /onboarding drops the trial.

export type WelcomeAuthGate = "wait" | "redirect" | "verify";

/**
 * `authReady` is true only after authStateReady and the auth listener have
 * both settled. Until then the gate waits, even when the user is still null.
 */
export function welcomeAuthGate(input: {
  authReady: boolean;
  hasUser: boolean;
  hasSessionId: boolean;
}): WelcomeAuthGate {
  if (!input.authReady) return "wait";
  if (!input.hasUser) return "redirect";
  if (!input.hasSessionId) return "wait";
  return "verify";
}
