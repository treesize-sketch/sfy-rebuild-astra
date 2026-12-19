import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CAPTIONED } from "../src/lib/exerciseVideos";

describe("local test bucket", () => {
  if (!process.env.SFY_DEMO_DIR) throw Error("Set SFY_DEMO_DIR to the local clip root");
  const DEMOS = resolve(process.env.SFY_DEMO_DIR);
  const captions = resolve("public/demos");
  it("every captioned clip has its .mp4 and a non-empty WebVTT on disk", () => {
    // every clip in the library speaks, so every clip is captioned (2026-09-28)
    expect(CAPTIONED.size).toBe(170); // + wave 10 (5)
    for (const slug of CAPTIONED) {
      expect(existsSync(`${DEMOS}/${slug}.mp4`), `${slug}.mp4`).toBe(true);
      const header = readFileSync(resolve(DEMOS, slug + ".mp4"));
      expect(header.toString("ascii", 4, 8), slug).toBe("ftyp");
      expect(header.includes(Buffer.from("mdat")), slug).toBe(true);
      const vtt = readFileSync(`${captions}/${slug}.vtt`, "utf8");
      expect(vtt.startsWith("WEBVTT"), slug).toBe(true);
      expect(vtt.match(/-->/g)?.length ?? 0, slug).toBeGreaterThan(0);
    }
  });

  it("no clip in the library is left uncaptioned", () => {
    // A new clip landing without its .vtt would silently fall back to the rotating
    // program cues. Every file on disk must be in CAPTIONED.
    const onDisk = [
      ...readdirSync(DEMOS).filter((f) => f.endsWith(".mp4")).map((f) => f.slice(0, -4)),
      ...readdirSync(`${DEMOS}/mobility`).filter((f) => f.endsWith(".mp4")).map((f) => "mobility/" + f.slice(0, -4)),
    ];
    expect(onDisk.filter((s) => !CAPTIONED.has(s))).toEqual([]);
  });

});
