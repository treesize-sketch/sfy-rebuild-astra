import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { expect, it } from "vitest";
import { sha256 } from "./programInventory.json";

// Snapshot hashes are review inputs. Never regenerate them during a test.
it("accounts for every authored file, including binary documents", () => {
  const files = readdirSync("programs", { recursive: true, encoding: "utf8" })
    .map(name => "programs/" + name.replaceAll("\\", "/"))
    .filter(file => statSync(file).isFile());
  expect(files.sort()).toEqual(Object.keys(sha256).filter(file => file.startsWith("programs/")).sort());
});

it.each(Object.entries(sha256))("preserves the original bytes of %s", (file, pinned) => {
  expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(pinned);
});
