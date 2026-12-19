import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { BLOCK_SOURCES } from "@/lib/blockData";
import expected from "../tools-node/expected_block_keys.json";
import { pairs, sha256 } from "./programInventory.json";

it("covers exactly the 18 expected, nonempty runtime blocks", () => {
  const keys = [...expected].sort();
  expect(keys).toHaveLength(18);
  expect(Object.keys(BLOCK_SOURCES).sort()).toEqual(keys);
  expect(Object.keys(pairs).sort()).toEqual(keys);
  for (const key of keys) expect(BLOCK_SOURCES[key].trim().length, key).toBeGreaterThan(0);
});

it.each(Object.entries(pairs))("checks embedded and archived bytes for %s", (key, pair) => {
  const embedded = Buffer.from(BLOCK_SOURCES[key], "utf8");
  const archived = readFileSync(pair.markdown);
  expect(Object.hasOwn(sha256, pair.markdown)).toBe(true);
  if ("embeddedSha256" in pair) {
    // The timed Engine transcription was never embedded (snapshot TODO.md:678).
    // Pin both sides until reconciliation is explicitly approved.
    expect(key).toBe("engine_efficient");
    expect(pair.status).toBe("drift");
    expect(embedded.equals(archived)).toBe(false);
    expect(createHash("sha256").update(embedded).digest("hex")).toBe(pair.embeddedSha256);
  } else {
    expect(pair.status).toBe("exact");
    expect(embedded.equals(archived), pair.markdown).toBe(true);
  }
});
