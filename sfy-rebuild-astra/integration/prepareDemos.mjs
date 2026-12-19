// Private, low-resolution transport fixtures. Never use these as published edits.
import { existsSync, readFileSync, realpathSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, relative, dirname, isAbsolute, sep } from "node:path";
import { createRequire } from "node:module";

const { CAPTIONED } = createRequire(import.meta.url)("../src/lib/exerciseVideos.ts");
const exceptions = JSON.parse(readFileSync("integration/demoSources.json", "utf8"));
const [rawDir, output, executable = "ffmpeg"] = process.argv.slice(2);
if (!rawDir || !output) throw Error("Provide a raw source directory and a new private output folder");
const source = realpathSync(rawDir);
const target = resolve(realpathSync(dirname(resolve(output))), resolve(output).split(sep).at(-1));
function inside(root) {
  const path = relative(root, target);
  return !isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep);
}
if (existsSync(target) || inside(source) || inside(resolve(".."))) throw Error("Use a new folder outside the repository and source directory");

const inputs = [...CAPTIONED].map(slug => {
  const [name, start = 0, end] = exceptions[slug] ?? [slug + ".mp4"];
  const file = realpathSync(resolve(source, name));
  if (!file.startsWith(source + sep)) throw Error("Invalid source " + slug);
  return { file, start, end, slug };
});
mkdirSync(target);
mkdirSync(resolve(target, "mobility"));
for (const { file, start, end, slug } of inputs) {
  const result = spawnSync(executable, [
    "-nostdin", "-loglevel", "error", "-threads", "3", "-ss", String(start), "-i", file,
    ...(end ? ["-t", String(end - start)] : []),
    "-map_metadata", "-1", "-map", "0:v:0", "-vf", "fps=12,scale=-2:288,format=yuv420p",
    "-c:v", "libx264", "-threads", "2", "-preset", "ultrafast", "-crf", "28",
    ...(slug === "knee-push-up" ? ["-map", "0:a:0", "-c:a", "aac"] : ["-an"]),
    "-movflags", "+faststart", resolve(target, slug + ".mp4"),
  ], { windowsHide: true, stdio: "inherit" });
  if (result.status !== 0) throw result.error ?? Error("Encoding failed for " + slug);
  console.log(slug);
}
