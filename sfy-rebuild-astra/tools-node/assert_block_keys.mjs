import fs from "node:fs";
import { loadBlockSources } from "./lib/load_block_sources.mjs";

const expectedPath = new URL("./expected_block_keys.json", import.meta.url);

try {
    const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));
    if (!Array.isArray(expected) || expected.some(key => typeof key !== "string")) {
          throw new Error("expected_block_keys.json must be an array of strings");
    }
    const duplicates = expected.filter((key, index) => expected.indexOf(key) !== index);
    if (duplicates.length) throw new Error(`expected key list has duplicates: ${[...new Set(duplicates)].join(", ")}`);

  const sources = loadBlockSources();
    const actualKeys = Object.keys(sources);
    const expectedSet = new Set(expected);
    const missing = expected.filter(key => !Object.hasOwn(sources, key));
    const unexpected = actualKeys.filter(key => !expectedSet.has(key));
    if (missing.length || unexpected.length) {
          throw new Error([
                  "BLOCK_SOURCES key set drifted.",
                  `Missing: ${missing.join(", ") || "none"}`,
                  `Unexpected: ${unexpected.join(", ") || "none"}`,
                ].join("\n"));
    }

  const empty = expected.filter(key => typeof sources[key] !== "string" || sources[key].trim() === "");
    if (empty.length) throw new Error(`BLOCK_SOURCES has empty values: ${empty.join(", ")}`);

  console.log(`BLOCK_SOURCES OK: ${actualKeys.length} expected keys; all values are non-empty.`);
} catch (error) {
    console.error(`assert_block_keys: ${error.message}`);
    process.exitCode = 1;
}
