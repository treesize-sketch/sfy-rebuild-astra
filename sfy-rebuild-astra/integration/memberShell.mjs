// Run against a built app and fresh demo emulators. No live accounts.
import { createRequire } from "node:module";
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
const require = createRequire(import.meta.url);
const { localAdmin } = require("../src/server/identity.ts");
const { db, auth } = localAdmin();
const origin = "http://127.0.0.1:3341";
// Keep CLI configuration out of Next. Only the isolated endpoints are needed.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(path|systemroot|windir|temp|tmp|userprofile|comspec|NEXT_TELEMETRY_DISABLED|FIRESTORE_EMULATOR_HOST|FIREBASE_AUTH_EMULATOR_HOST)$/i.test(key)));
const server = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "-H","127.0.0.1","-p","3341"],
  { stdio:"inherit", windowsHide:true, env });
let browser;
try {
  const password = randomUUID();
  async function seed(name) {
    const user = await auth.createUser({ email: randomUUID()+"@example.test", password });
    await db.doc("users/"+user.uid).set({ name, programCursorWeek: 1, assessmentCompleted: true,
      ageBand:"45-64", timeTier:"efficient", equipmentTier:"full_gym", skillTier:"intermediate" });
    return user;
  }
  const first = await seed("Taylor Demo");
  const second = await seed("Alex Demo");
  await db.doc("workouts/"+first.uid+"/sessions/week1_push_d0").set({ finishedAt: new Date().toISOString() });
  for (let n=0; n<60; n++) {
    if (server.exitCode != null) throw Error("Server failed to start");
    if (await fetch(origin).then(r => r.ok).catch(() => false)) break;
    await new Promise(resolve => setTimeout(resolve,250));
  }
  browser = await chromium.launch({ channel:"chrome", headless:true });
  const page = await browser.newPage({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", msg => { if (msg.type() === "error") console.log(msg.text().slice(0,160)); });
  page.on("pageerror", err => console.log(err.message));
  page.on("response", r => { if (r.status() === 404) console.log("Missing",new URL(r.url()).pathname); });
  const click = name => page.getByRole("button",{name,exact:true}).click();
  const link = name => page.getByRole("link",{name,exact:true}).click();
  const shown = text => page.getByText(text,{exact:true}).first().waitFor();
  const signIn = async user => {
    await page.getByLabel("Email",{exact:true}).fill(user.email);
    await page.getByLabel("Password").fill(password);
    await click("Sign in");
    await shown("Your home base");
  };
  await page.goto(origin+"/dashboard");
  await signIn(first);
  if (process.env.SFY_SMOKE_SCREEN) await page.screenshot({path: process.env.SFY_SMOKE_SCREEN});
  await click("Got it");
  await page.reload();
  await page.getByRole("heading",{name:"Today"}).waitFor();
  assert.equal(await page.getByText("Your home base").count(),0);
  await link("Workout");
  await shown("Keep SFY one tap away");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),390);
  await click("Not now");
  await page.reload();
  await shown("Your 22-week program");
  await click("Feedback");
  const send = page.getByRole("button",{name:"Send feedback"});
  assert(await send.isDisabled());
  await page.locator("textarea").fill("   Screen test   ");
  await send.click();
  await shown("Thanks. Your feedback is in.");
  await click("Close feedback");
  const docs = await db.collection("feedback").where("uid","==",first.uid).get();
  assert.equal(docs.size,1);
  const saved = docs.docs[0].data();
  assert.equal(saved.text,"Screen test");
  assert.equal(saved.path,"/workout");
  assert.equal(saved.status,"open");
  assert.equal(saved.email,first.email);
  assert.equal(await page.locator("[data-a2hs]").count(),0);
  await page.goBack();
  await page.getByRole("heading",{name:"Today"}).waitFor();
  await link("Settings");
  await shown(first.email);
  await page.evaluate(() => localStorage.setItem("sfy_snapshot","private"));
  await click("Sign out");
  await page.waitForURL(origin+"/");
  await page.getByLabel("Password").waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("sfy_snapshot")),null);
  await page.goto(origin+"/dashboard");
  await signIn(second);
  await link("Settings");
  await shown(second.email);
  assert(!(await page.locator("body").innerText()).includes(first.email));
  assert.deepEqual(errors,[]);
  console.log("390px account switch, sign-out, install tip, feedback, reload and back passed");
} finally {
  await browser?.close();
  server.kill();
  await db.terminate();
}
