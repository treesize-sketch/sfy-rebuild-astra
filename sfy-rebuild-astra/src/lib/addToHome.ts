// Soft add-to-home-screen tip after session one (Checkout C3).
//
// Once, dismissible, remembered per member in localStorage. Plain steps only.
// This is not an install banner: no web app manifest, no service worker, and
// no beforeinstallprompt. The tip is optional and easy to close.

export const A2HS_DISMISS_EVENT = "sfy-a2hs";

export function a2hsDismissKey(uid: string): string {
  return `sfy_a2hs_${uid}`;
}

export const ADD_TO_HOME = {
  kicker: "Optional",
  headline: "Keep SFY one tap away",
  body: "Add it to your home screen. Tomorrow's session opens from there.",
  iphoneTitle: "On an iPhone",
  iphone: [
    "Open SFY in Safari.",
    "Tap the Share button.",
    "Tap Add to Home Screen, then Add.",
  ],
  androidTitle: "On Android",
  android: [
    "Open SFY in Chrome.",
    "Tap the three-dot menu.",
    "Tap Add to Home screen, then Add.",
  ],
  dismiss: "Not now",
} as const;

/** Session one, until they dismiss it. Later sessions and a remembered dismiss stay quiet. */
export function shouldShowAddToHome(input: { sessionOne: boolean; dismissed: boolean }): boolean {
  return input.sessionOne && !input.dismissed;
}

/** Review/support helper. Production dismiss only writes the key. */
export function clearAddToHomeDismissed(uid: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(a2hsDismissKey(uid));
  } catch {
    // Private mode. The event still lets this tab re-read.
  }
  window.dispatchEvent(new Event(A2HS_DISMISS_EVENT));
}
