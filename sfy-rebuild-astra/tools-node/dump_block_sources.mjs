import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadBlockSources } from "./lib/load_block_sources.mjs";

const requestedDir = process.argv[2];
const outputDir = requestedDir
  ? path.resolve(requestedDir)
    : fs.mkdtempSync(path.join(os.tmpdir(), "sfy-block-sources-"));
fs.mkdirSync(outputDir, { recursive: true });

for (const [key, value] of Object.entries(loadBlockSources())) {
    if (typeof value !== "string") throw new Error(`BLOCK_SOURCES.${key} is not a string`);
    fs.writeFileSync(path.join(outputDir, `${key}.md`), value, "utf8");
}

console.log(outputDir);
