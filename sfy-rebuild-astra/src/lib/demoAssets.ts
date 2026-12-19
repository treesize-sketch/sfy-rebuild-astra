// demoAssets.ts: the ONE place that decides where Derek's demo clips and
// captions are served from.
//
// Everything else keeps the logical path "/demos/<slug>.mp4" (and ".vtt"):
// exerciseVideos.ts, mobilityRoutine.ts, cooldownRoutine.ts, the segments
// /api/session returns, and sessions already saved in Firestore. Only the URL
// handed to <video> and <track> goes through demoAssetUrl(). So moving the
// files changes no lookup, no test expectation, no session shape (no C-cache
// bump) and no saved document (C-history).
//
// Sources:
//   "local"    served from this deployment's public/demos. Today's behaviour.
//   "firebase" served from the Firebase Storage bucket under a versioned
//              folder, demos/<DEMO_ASSET_VERSION>/<same relative path>.
//
// Cache busting: every upload goes to a NEW version folder and bumps
// DEMO_ASSET_VERSION, so a re-trimmed clip or an edited .vtt gets a new URL.
// Objects are uploaded as immutable, which is only safe because a version
// folder is never overwritten.

export type DemoAssetSource = "local" | "firebase";

/** Where clips come from. Stays "local" until the bucket upload for
 * DEMO_ASSET_VERSION is verified; the flip is a reviewed one-line change. */
export const DEMO_ASSET_SOURCE: DemoAssetSource = "firebase";

/** The sfy-coach default bucket (Firebase web app config). */
export const DEMO_ASSET_BUCKET = "sfy-coach.firebasestorage.app";

/** Folder under demos/ in the bucket. Bump on every upload; never reuse one. */
export const DEMO_ASSET_VERSION = "v1";

const FIREBASE_OBJECTS = `https://firebasestorage.googleapis.com/v0/b/${DEMO_ASSET_BUCKET}/o/`;
const PREFIX = "/demos/";

/** Browser URL for a logical demo path ("/demos/back-squat.mp4",
 * "/demos/mobility/neck.vtt"). Anything not under /demos/ is returned as is. */
export function demoAssetUrl(path: string, source: DemoAssetSource = DEMO_ASSET_SOURCE): string {
  if (source !== "firebase" || !path.startsWith(PREFIX)) return path;
  const object = `demos/${DEMO_ASSET_VERSION}/${path.slice(PREFIX.length)}`;
  // Firebase's download endpoint takes the whole object name as ONE path
  // segment, so the folder slashes are encoded too (demos%2Fv1%2F...).
  return `${FIREBASE_OBJECTS}${encodeURIComponent(object)}?alt=media`;
}

/** True when demo URLs are on another origin. A cross-origin <track> only
 * loads when its <video> has crossOrigin="anonymous" AND the bucket answers
 * with CORS headers, so the player sets the attribute only in this case and
 * the rendered markup in "local" mode is unchanged. */
export function demoAssetsCrossOrigin(source: DemoAssetSource = DEMO_ASSET_SOURCE): boolean {
  return source === "firebase";
}
