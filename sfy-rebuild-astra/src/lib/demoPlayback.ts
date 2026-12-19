import { CAPTIONED } from "./exerciseVideos";

// The historical resolver is tested for parity only. Preserve its logical paths
// in workouts, but never pass a stored URL straight to a media element.
export function localDemo(path: string | undefined, bucket = "http://127.0.0.1:9198") {
  if (!path || !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(bucket)) return null;
  if (Number(bucket.split(":").at(-1)) > 65535) return null;
  const slug = /^\/demos\/((?:mobility\/)?[a-z0-9-]+)\.mp4$/.exec(path)?.[1];
  if (!slug || !CAPTIONED.has(slug)) return null;
  const base = bucket + "/demos/v1/" + slug;
  return { video: base + ".mp4", track: base + ".vtt" };
}
