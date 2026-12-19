import { createServer } from "node:http";
import { createReadStream, statSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { once } from "node:events";
import { pathToFileURL } from "node:url";

const { CAPTIONED } = createRequire(import.meta.url)("../src/lib/exerciseVideos.ts");

export async function startBucket(root, origin, port = 0) {
  if (!root || !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(origin))
    throw Error("Set SFY_DEMO_DIR and use a local app origin");
  const clips = realpathSync(root);
  const captions = realpathSync("public/demos");
  const server = createServer((req, res) => {
    const fail = code => { res.writeHead(code); res.end(); };
    if (req.headers.origin !== origin) return fail(403);
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Cache-Control", "private, no-store");
    if (!["HEAD", "GET"].includes(req.method)) return fail(405);
    const match = /^\/demos\/v1\/((?:mobility\/)?[a-z0-9-]+)\.(mp4|vtt)$/.exec(req.url);
    if (!match || !CAPTIONED.has(match[1])) return fail(404);
    const video = match[2] === "mp4";
    const base = video ? clips : captions;
    try {
      const file = realpathSync(resolve(base, match[1] + "." + match[2]));
      if (!file.startsWith(base + sep)) return fail(403);
      const size = statSync(file).size;
      const range = req.headers.range;
      const parts = /^bytes=(\d+)-(\d*)$/.exec(range ?? "");
      const start = Number(parts?.[1] ?? 0);
      const end = Math.min(size - 1, Number(parts?.[2] || size - 1));
      if ((range && !parts) || start > end) return fail(416);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", video ? "video/mp4" : "text/vtt; charset=utf-8");
      res.setHeader("Content-Length", end - start + 1);
      if (range) res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
      res.writeHead(range ? 206 : 200);
      if (req.method === "HEAD") return res.end();
      createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
    } catch { fail(404); }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startBucket(process.env.SFY_DEMO_DIR, process.argv[2] ?? "http://localhost:3000", 9198);
  console.log("Local demo bucket listening on 127.0.0.1:9198");
}
