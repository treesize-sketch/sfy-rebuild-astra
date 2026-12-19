import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DEFAULT_SOURCE_PATH = path.join(REPO_ROOT, "src/lib/blockData.ts");

export function loadBlockSources(sourcePath = DEFAULT_SOURCE_PATH) {
    const source = fs.readFileSync(sourcePath, "utf8");
    const marker = source.indexOf("BLOCK_SOURCES");
    if (marker < 0) throw new Error(`BLOCK_SOURCES export not found in ${sourcePath}`);

  const start = source.indexOf("{", marker);
    if (start < 0) throw new Error(`BLOCK_SOURCES object not found in ${sourcePath}`);

  let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < source.length; i += 1) {
          const ch = source[i];
          if (inString) {
                  if (escaped) escaped = false;
                  else if (ch === "\\") escaped = true;
                  else if (ch === '"') inString = false;
                  continue;
          }
          if (ch === '"') {
                  inString = true;
          } else if (ch === "{") {
                  depth += 1;
          } else if (ch === "}" && --depth === 0) {
                  try {
                            const blockSources = JSON.parse(source.slice(start, i + 1));
                            if (!blockSources || typeof blockSources !== "object" || Array.isArray(blockSources)) {
                                        throw new Error("export is not an object");
                            }
                            return blockSources;
                  } catch (error) {
                            throw new Error(`Could not parse BLOCK_SOURCES in ${sourcePath}: ${error.message}`, { cause: error });
                  }
          }
    }

  throw new Error(`Unterminated BLOCK_SOURCES object in ${sourcePath}`);
}
