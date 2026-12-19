import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, relative, sep, isAbsolute } from "node:path";

const archive = resolve("reference");

export function assertOutsideArchive(file) {
  const path = relative(archive, resolve(file));
  if (path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path)) {
    throw new Error("Reference dependency: " + file);
  }
}

export function checkCss(css) {
  // Reference homepage spacer (reference/src/app/page.tsx:40).
  if (css.includes(String.raw`.h-\[184px\]`)) {
    throw new Error("Reference-only Tailwind utility in generated CSS");
  }
}

export function auditBuild(root) {
  const artifacts = (folder, suffix) => readdirSync(resolve(root, folder), { recursive: true })
    .filter(file => file.endsWith(suffix)).map(file => resolve(root, folder, file));
  const traces = artifacts("server", ".nft.json");
  const styles = artifacts("static", ".css");
  if (!traces.length || !styles.length) throw new Error("Expected Next traces and CSS");
  for (const trace of traces) {
    const { files } = JSON.parse(readFileSync(trace, "utf8"));
    for (const file of files) assertOutsideArchive(resolve(dirname(trace), file));
  }
  for (const file of styles) checkCss(readFileSync(file, "utf8"));
}
