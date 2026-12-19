import { describe, it, expect } from "vitest";
import {
  demoAssetUrl,
  demoAssetsCrossOrigin,
  DEMO_ASSET_SOURCE,
  DEMO_ASSET_BUCKET,
  DEMO_ASSET_VERSION,
} from "./demoAssets";
import { findDemoUrl } from "./exerciseVideos";
import { MOBILITY_SECTIONS } from "./mobilityRoutine";

describe("demoAssetUrl", () => {
  it("ships in firebase mode, serving the verified demos/v1 upload", () => {
    // The flip to "firebase" is its own reviewed change, made after the upload
    // for DEMO_ASSET_VERSION was verified. This line moves with it.
    expect(DEMO_ASSET_SOURCE).toBe("firebase");
    expect(demoAssetUrl("/demos/back-squat.mp4")).toBe(
      "https://firebasestorage.googleapis.com/v0/b/sfy-coach.firebasestorage.app/o/demos%2Fv1%2Fback-squat.mp4?alt=media",
    );
    expect(demoAssetsCrossOrigin()).toBe(true);
  });

  it("local mode returns every logical path untouched", () => {
    for (const p of ["/demos/back-squat.mp4", "/demos/back-squat.vtt", "/demos/mobility/neck.mp4", "/demos/mobility/neck.vtt"]) {
      expect(demoAssetUrl(p, "local")).toBe(p);
    }
  });

  it("firebase mode serves from the versioned folder in the sfy-coach bucket", () => {
    expect(DEMO_ASSET_BUCKET).toBe("sfy-coach.firebasestorage.app");
    const v = DEMO_ASSET_VERSION;
    expect(demoAssetUrl("/demos/back-squat.mp4", "firebase")).toBe(
      `https://firebasestorage.googleapis.com/v0/b/sfy-coach.firebasestorage.app/o/demos%2F${v}%2Fback-squat.mp4?alt=media`,
    );
    // Captions resolve beside their clip, so a <track> and its <video> always
    // come from the same version.
    expect(demoAssetUrl("/demos/back-squat.vtt", "firebase")).toBe(
      `https://firebasestorage.googleapis.com/v0/b/sfy-coach.firebasestorage.app/o/demos%2F${v}%2Fback-squat.vtt?alt=media`,
    );
    // The warm-up clips keep their one folder level.
    expect(demoAssetUrl("/demos/mobility/neck.mp4", "firebase")).toBe(
      `https://firebasestorage.googleapis.com/v0/b/sfy-coach.firebasestorage.app/o/demos%2F${v}%2Fmobility%2Fneck.mp4?alt=media`,
    );
    expect(demoAssetsCrossOrigin("firebase")).toBe(true);
  });

  it("leaves anything outside /demos/ alone in either mode", () => {
    for (const p of ["/results-screen/in-app-clip-20s.mp4", "https://old.mp4", "", "/demosx/a.mp4"]) {
      expect(demoAssetUrl(p, "firebase")).toBe(p);
      expect(demoAssetUrl(p, "local")).toBe(p);
    }
  });

  it("the version is a single safe path segment", () => {
    expect(DEMO_ASSET_VERSION).toMatch(/^[a-z0-9][a-z0-9-]*$/);
  });

  it("every demo URL the app builds is under /demos/, so this one base covers it", () => {
    const urls = [
      findDemoUrl("Back Squat"),
      findDemoUrl("Push-Up"),
      ...MOBILITY_SECTIONS.map((s) => s.videoUrl),
    ];
    for (const u of urls) {
      expect(u, String(u)).toMatch(/^\/demos\/[a-z0-9/-]+\.mp4$/);
      expect(demoAssetUrl(u as string, "firebase")).toContain(encodeURIComponent(`demos/${DEMO_ASSET_VERSION}/`));
    }
  });
});
