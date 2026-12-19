// The /snapshot page forwards snapshot_* events to Vercel Analytics through its
// own va() call. The Vercel script reads va("event", { name, data }). A bare
// string name posts without `en` and the /event ingest answers HTTP 400. The
// page is a client component with no exported helper, so this reads the source
// and locks the call shape (and that the forwarding is still there).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const PAGE = readFileSync(fileURLToPath(new URL("../app/snapshot/page.tsx", import.meta.url)), "utf8");

describe("snapshot page Vercel Analytics call shape", () => {
  it("forwards snapshot events to va as { name, data }", () => {
    expect(PAGE).toContain('analyticsWindow.va?.("event", { name, data: properties });');
  });

  it("never passes the event name to va as a bare string", () => {
    expect(PAGE).not.toMatch(/\bva\?\.\(\s*"event"\s*,\s*[A-Za-z_$]/);
  });
});
