import { ESLint } from "eslint";
import { expect, it } from "vitest";
import { CAPTIONED } from "@/lib/exerciseVideos";
import { localDemo } from "@/lib/demoPlayback";
import { readFileSync } from "node:fs";

it("isolates playback from production and pairs all local captions", () => {
  for (const slug of CAPTIONED) {
    expect(localDemo("/demos/" + slug + ".mp4")).toEqual({
      video: "http://127.0.0.1:9198/demos/v1/" + slug + ".mp4",
      track: "http://127.0.0.1:9198/demos/v1/" + slug + ".vtt",
    });
  }
  expect(readFileSync("src/lib/demoAssets.ts", "utf8")).toContain('DEMO_ASSET_VERSION = "v1"');
  for (const path of ["https://example.org/demos/back-squat.mp4", "/demos/../back-squat.mp4",
    "/demos/no-such-clip.mp4", "/demos/back-squat.mp4?raw", "//example.org/demos/back-squat.mp4"])
    expect(localDemo(path)).toBeNull();
  for (const origin of ["https://example.org", "http://127.0.0.1:9000@evil", "http://127.0.0.1:70000"])
    expect(localDemo("/demos/back-squat.mp4", origin)).toBeNull();
});

it("prevents accidental use of the historical bucket in the runtime", async () => {
  const eslint = new ESLint();
  for (const path of ["@/lib/demoAssets", "../lib/demoAssets", "./demoAssets"]) {
    const [result] = await eslint.lintText('export { demoAssetUrl } from "' + path + '";',
      { filePath: "src/components/Example.tsx" });
    expect(result.messages.map(m => m.ruleId)).toContain("no-restricted-imports");
  }
}, 15000);
