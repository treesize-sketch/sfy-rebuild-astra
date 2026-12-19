// Pixel advanced matching: a signed-in member's email and uid reach
// fbq("init") hashed, with the same values the server's Conversions API copy
// sends (C-capi), so both copies of an event match the same person.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hashMetaEmail, hashMetaExternalId } from "./metaCapi";
import { emailFromFetchInit, pixelUserData } from "./metaPixel";

const pixel = readFileSync(new URL("../components/MetaPixel.tsx", import.meta.url), "utf8");

describe("pixelUserData", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("hashes exactly like the server, so browser and server copies match", async () => {
    const ud = await pixelUserData({ email: "  Ana@Example.COM ", uid: " uid_123 " });
    expect(ud).toEqual({
      em: hashMetaEmail("  Ana@Example.COM "),
      external_id: hashMetaExternalId(" uid_123 "),
    });
    expect(ud!.em).toMatch(/^[0-9a-f]{64}$/);
  });

  it("never carries the raw values", async () => {
    const json = JSON.stringify(await pixelUserData({ email: "ana@example.com", uid: "uid_123" }));
    expect(json).not.toContain("ana@example.com");
    expect(json).not.toContain("uid_123");
  });

  it("sends only what it has, and nothing for a signed-out visitor", async () => {
    expect(await pixelUserData({ email: "a@b.com" })).toEqual({ em: hashMetaEmail("a@b.com") });
    expect(await pixelUserData({ uid: "u1" })).toEqual({ external_id: hashMetaExternalId("u1") });
    expect(await pixelUserData({ email: " ", uid: null })).toBeNull();
    expect(await pixelUserData({})).toBeNull();
  });

  it("returns null instead of throwing when the browser cannot hash", async () => {
    vi.stubGlobal("crypto", {
      subtle: {
        digest: () => {
          throw new Error("no subtle crypto");
        },
      },
    });
    await expect(pixelUserData({ email: "a@b.com" })).resolves.toBeNull();
  });
});

describe("emailFromFetchInit", () => {
  it("reads the email a /api/snapshot-capture body carries", () => {
    expect(emailFromFetchInit({ body: JSON.stringify({ email: "a@b.com", eventId: "Lead_x" }) })).toBe("a@b.com");
  });

  it("ignores anything that is not an email in a JSON string body", () => {
    expect(emailFromFetchInit(undefined)).toBeUndefined();
    expect(emailFromFetchInit({ body: "not json" })).toBeUndefined();
    expect(emailFromFetchInit({ body: JSON.stringify({ email: "nope" }) })).toBeUndefined();
    expect(emailFromFetchInit({ body: JSON.stringify({ email: 5 }) })).toBeUndefined();
  });
});

describe("where advanced matching is wired", () => {
  it("waits for auth, at most 1.5 s, before the first init", () => {
    expect(pixel).toContain("const AUTH_WAIT_MS=1500;");
    expect(pixel).toContain("setTimeout(()=>setWaited(true),AUTH_WAIT_MS)");
    expect(pixel).toContain("(loading&&!waited))return;");
    expect(pixel).toContain("onLoad={()=>setLoaded(true)}");
  });

  it("inits with hashed user data, and a plain init when there is none", () => {
    expect(pixel).toContain("pixelUserData({email:user?.email,uid})");
    expect(pixel).toContain('if(ud)window.fbq("init",id,ud);else window.fbq("init",id);window.fbq("track","PageView");');
  });

  it("never hands a raw email or uid to fbq", () => {
    for (const call of pixel.match(/window\.fbq\([^)]*\)/g) ?? []) {
      expect(call).not.toMatch(/email|uid|user/);
    }
  });

  it("a later sign-in re-inits with no second PageView", () => {
    const rematch = pixel.slice(pixel.indexOf('}else if(ud)window.fbq("init",id,ud);'));
    expect(rematch).toMatch(/^\}else if\(ud\)window\.fbq\("init",id,ud\);m\.current=uid\}/);
  });

  it("an email typed on /snapshot re-inits before the Lead fires, unless a member is signed in", () => {
    expect(pixel).toContain("em=emailFromFetchInit(a[1])");
    expect(pixel).toContain(
      'if(em&&!m.current)void pixelUserData({email:em}).then(ud=>{if(ud&&i.current&&typeof window.fbq==="function")window.fbq("init",id,ud);lead()});else lead();'
    );
  });
});
