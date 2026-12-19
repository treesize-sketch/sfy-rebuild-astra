import { createRequire } from "node:module";
import { createServer } from "node:http";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { startBucket } from "./demoBucket.mjs";

const script = await build({
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import { createRoot } from "react-dom/client";
    import { DemoPlayer } from "./src/components/DemoPlayer";
    const root = createRoot(document.getElementById("app"));
    window.showClip = (path, bucket) => root.render(<DemoPlayer
      path={path} title="Exercise demo" cue="Test instructions" bucket={bucket} />);
  ` },
  bundle: true, write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
});
const app = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end('<!doctype html><meta name="viewport" content="width=device-width"><div id="app"></div>');
});
app.listen(0, "127.0.0.1");
await once(app, "listening");
const origin = "http://127.0.0.1:" + app.address().port;
let bucket, browser;
try {
  bucket = await startBucket(process.env.SFY_DEMO_DIR, origin);
  const base = "http://127.0.0.1:" + bucket.address().port;
  const clip = base + "/demos/v1/knee-push-up.mp4";
  assert.equal((await fetch(clip, { headers: { Origin: "https://example.org" } })).status, 403);
  const part = await fetch(clip, { headers: { Origin: origin, Range: "bytes=0-31" } });
  assert.equal(part.status, 206);
  assert.equal((await part.arrayBuffer()).byteLength, 32);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  await page.goto(origin);
  await page.addScriptTag({ content: script.outputFiles[0].text });
  await page.evaluate(url => window.showClip("/demos/knee-push-up.mp4", url), base);
  const video = page.locator("video");
  await video.evaluate(async v => { v.muted = true; v.textTracks[0].mode = "showing"; await v.play(); });
  await page.waitForFunction(() => {
    const v = document.querySelector("video");
    return v.currentTime > 0.2 && v.videoWidth > 0 && v.textTracks[0].activeCues?.length;
  });
  assert.match(await video.evaluate(v => v.textTracks[0].activeCues[0].text), /knees/i);
  assert.ok((await video.boundingBox()).width <= 390);
  await page.route("**/back-squat.mp4", route => route.fulfill({ status: 404,
    headers: { "Access-Control-Allow-Origin": origin } }));
  await page.evaluate(url => window.showClip("/demos/back-squat.mp4", url), base);
  await page.getByText("Demo unavailable. Test instructions").waitFor();
  await page.unroute("**/back-squat.mp4");
  if (process.argv.includes("--library")) {
    const { CAPTIONED } = createRequire(import.meta.url)("../src/lib/exerciseVideos.ts");
    const results = await page.evaluate(async ({ base, slugs }) => {
      const mismatches = [];
      for (const slug of slugs) {
        const player = document.createElement("video");
        player.muted = true;
        player.preload = "auto";
        player.crossOrigin = "anonymous";
        const item = document.createElement("track");
        item.kind = "captions";
        item.default = true;
        const loaded = (node, event) => new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(Error("Timeout " + slug + " " + event)), 10000);
          node.addEventListener(event, () => { clearTimeout(timeout); resolve(); }, {once:true});
          node.addEventListener("error", () => reject(Error(slug + " " + event)), {once:true});
        });
        const ready = Promise.all([loaded(player, "loadeddata"), loaded(item, "load")]);
        player.appendChild(item);
        item.track.mode = "hidden";
        item.src = base + "/demos/v1/" + slug + ".vtt";
        player.src = base + "/demos/v1/" + slug + ".mp4";
        document.body.appendChild(player);
        await ready;
        const cues = item.track.cues;
        if (!player.videoWidth || !cues?.length) throw Error(slug);
        if (cues[cues.length - 1].endTime > player.duration + 0.25) mismatches.push(slug);
        player.remove();
        player.removeAttribute("src");
        player.load();
      }
      return mismatches;
    }, { base, slugs: [...CAPTIONED] });
    console.log("Decoded video and parsed captions for", CAPTIONED.size, "clips. Final cue past fixture duration:", results);
  }
  console.log("Chrome loaded a real clip and active caption at 390px. Range, CORS and missing demo passed.");
} finally {
  await browser?.close();
  bucket?.closeAllConnections();
  bucket?.close();
  app.closeAllConnections();
  app.close();
}
