import { createRequire } from "node:module";
const requireSdk = createRequire(import.meta.url);
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
const { initializeTestEnvironment, assertFails, assertSucceeds } = requireSdk("@firebase/rules-unit-testing");
const { doc, collection, setDoc, getDoc, getDocs, updateDoc, deleteDoc, deleteField, increment, setLogLevel } = requireSdk("firebase/firestore");
const { billingFields, loadProfile, patchProfile } = requireSdk("../src/stores/profile.ts");
const { localAdmin, verifiedMember } = requireSdk("../src/server/identity.ts");
const { requireLocalFirebase } = requireSdk("../src/server/environment.ts");

requireLocalFirebase();
setLogLevel("error");
const projectId = "demo-sfy-rebuild";
const env = await initializeTestEnvironment({
  projectId,
  firestore: { host: "127.0.0.1", port: 8080, rules: readFileSync("firestore.rules", "utf8") },
});
const a = env.authenticatedContext("a").firestore();
const b = env.authenticatedContext("b").firestore();
const guest = env.unauthenticatedContext().firestore();
const yes = assertSucceeds, no = assertFails;
try {
  const { db } = localAdmin();
  {
  const {resumeChats,appendChat}=requireSdk("../src/stores/chat.ts");
  const legacy={messages:[{role:"assistant",content:"Welcome"},{role:"user",content:"Where next?"}],updatedAt:"2026-09-01T00:00:00Z"};
  await yes(setDoc(doc(a,"chats/a"),legacy));
  await Promise.all([resumeChats(a,"a"),resumeChats(a,"a")]);
  const [thread]=await resumeChats(a,"a");
  assert.deepEqual(thread.messages,legacy.messages);
  assert.equal((await getDocs(collection(a,"chats/a/conversations"))).size,1);
  const answer={role:"assistant",content:"Open Today"};
  await appendChat(a,"a",thread,answer);
  await assert.rejects(appendChat(a,"a",thread,answer),/changed/);
  assert.deepEqual((await resumeChats(a,"a"))[0].messages,[...legacy.messages,answer]);
  assert.deepEqual((await getDoc(doc(a,"chats/a"))).data(),legacy);
  await no(getDoc(doc(b,"chats/a/conversations/legacy")));
  await yes(setDoc(doc(b,"chats/b"),legacy));
  await yes(setDoc(doc(b,"chats/b/conversations/prior"),{...legacy,messages:[...legacy.messages,answer]}));
  assert.deepEqual((await resumeChats(b,"b")).map(row=>row.id),["prior"]);
  }
  const signup = await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=local-fixture", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }),
  });
  const { idToken, localId } = await signup.json();
  assert.ok(idToken && localId);
  const req = token => new Request("http://localhost", { headers: { authorization: "Bearer " + token, uid: "other" } });
  assert.equal((await verifiedMember(req(idToken)))?.uid, localId);
  assert.equal(await verifiedMember(req("invalid")), null);
  assert.equal(await verifiedMember(new Request("http://localhost")), null);

  const fixtures = JSON.parse(readFileSync("src/lib/fixtures/c-progress-profile.json", "utf8"));
  for (const [id, fixture] of Object.entries(fixtures)) {
    const client = env.authenticatedContext(id).firestore();
    await db.doc("users/" + id).set({ ...fixture, unknownField: null, subscriptionStatus: "active" });
    const result = await loadProfile(client, id);
    assert.deepEqual(result.stored, { ...fixture, unknownField: null, subscriptionStatus: "active" });
    assert.equal(result.weightUnit, fixture.weightUnit ?? "lb");
    await patchProfile(client, id, { programCursorWeek: 4, onRamp: false });
    const changed = await loadProfile(client, id);
    assert.deepEqual(changed.stored, { ...result.stored, programCursorWeek: 4, onRamp: false });
    assert.equal(changed.onRamp, false);
  }
  const { refreshProgress } = requireSdk("../src/stores/progress.ts");
  const member = env.authenticatedContext("legacy").firestore();
  const legacy = fixtures.derek;
  await db.doc("users/legacy").set(legacy);
  const later = new Date("2026-10-20T05:00:00Z");
  const seed = await refreshProgress(member, "legacy", legacy, later);
  assert.equal(seed.week, 1);
  assert.equal((await loadProfile(member, "legacy")).stored.programCursorWeek, 1);
  await patchProfile(member, "legacy", { programCursorWeek: 5 });
  await assert.rejects(refreshProgress(member, "legacy", legacy, later), /Program changed/);
  assert.equal((await loadProfile(member, "legacy")).stored.programCursorWeek, 5);
  const { persistInjuryAction } = requireSdk("../src/stores/injuryAction.ts");
  const injuryStart = new Date("2026-11-02T00:00:00Z");
  await persistInjuryAction(member, "legacy", "save_injury", { region: "knee", side: "left" }, injuryStart);
  await Promise.all([
    persistInjuryAction(member, "legacy", "save_injury", { region: "knee", side: "left", note: "stairs" }),
    persistInjuryAction(member, "legacy", "save_injury", { region: "hip" }),
  ]);
  const injured = (await loadProfile(member, "legacy")).stored;
  assert.equal(injured.injuries.length, 2);
  assert.deepEqual(injured.injuries.find(i => i.region === "knee"),
    { region: "knee", side: "left", note: "stairs", since: injuryStart.toISOString() });
  assert.equal(injured.programCursorWeek, 5);
  await assert.rejects(persistInjuryAction(b, "legacy", "clear_injury", { region: "all" }));
  assert.deepEqual(await persistInjuryAction(member, "legacy", "clear_injury", { region: "all" }), []);
  const { recordCooper } = requireSdk("../src/stores/cooper.ts");
  const run = { modality: "run", durationMinutes: 12, week: 0, distance: 2100, unit: "m" };
  const firstTest = new Date("2026-01-05T12:00:00Z");
  const lastTest = new Date("2026-06-08T12:00:00Z");
  await assert.rejects(recordCooper(b, "legacy", run, firstTest));
  await Promise.all([recordCooper(member, "legacy", run, firstTest),
    recordCooper(member, "legacy", { ...run, week: 22, distance: 2450 }, lastTest)]);
  await recordCooper(member, "legacy", { ...run, week: 22, distance: 2400 }, lastTest);
  const afterRun = (await loadProfile(member, "legacy")).stored;
  assert.equal(afterRun.programCursorWeek, 5);
  assert.equal(afterRun.cooperResults.length, 2);
  assert.equal(afterRun.cooperResults.find(r => r.week === 22).vo2max, 42.4);
  const { activityRecorder, getGamification } = requireSdk("../src/stores/gamification.ts");
  const meal = activityRecorder(member, "legacy", "nutrition", firstTest);
  const workout = activityRecorder(member, "legacy", "workout", firstTest);
  const changes = await Promise.all([meal(), workout(), meal(), workout()]);
  assert.deepEqual(changes.flatMap(c => c.newBadges.map(badge => badge.id)), ["first_step"]);
  assert.deepEqual(await getGamification(member, "legacy"), {
    currentStreak: 1, longestStreak: 1, totalCheckIns: 1, lastDate: "2026-01-05",
    workoutCheckIns: 1, nutritionCheckIns: 1, badges: ["first_step"],
  });
  let clock = firstTest;
  const overnight = activityRecorder(member,"legacy","workout",()=>clock);
  clock = new Date(2026,0,6,0,1);
  assert.equal((await overnight()).state.lastDate,"2026-01-06");
  assert.equal((await overnight()).state.currentStreak,2);
  await assert.rejects(activityRecorder(b, "legacy", "manual", firstTest)());
  const { loadDay } = requireSdk("../src/stores/history.ts");
  const history = JSON.parse(readFileSync("src/lib/fixtures/c-history-session.json", "utf8"));
  await db.doc("workouts/a/sessions/week2_push_d0").set(history);
  const loaded = await loadDay(a, "a", history, history.originalSegments);
  assert.deepEqual(loaded.saved, history);
  assert.deepEqual(loaded.segments, history.segments);
  assert.equal(loaded.unit, "lb");
  const { commitProgramJump } = requireSdk("../src/lib/sessionArchiveStore.ts");
  const { writeBatch } = requireSdk("firebase/firestore");
  const tabs = [0,1].map(() => env.authenticatedContext("restart").firestore());
  const restart = { uid: "restart", currentAbsWeek: 23, absWeek: 1, shelveInProgress: true,
    supersededAt: "2026-12-01T00:00:00Z", programStartDate: "2026-11-24T00:00:00Z" };
  const live = "workouts/restart/sessions/week2_push_d0";
  await db.doc("users/restart").set({ programCursorWeek: 23, programStartDate: legacy.programStartDate });
  await db.doc(live).set(history);
  const attempts = await Promise.allSettled(tabs.map(tab => commitProgramJump(restart, tab)));
  assert.equal(attempts.filter(x => x.status === "fulfilled" && !x.value.noop).length, 1, JSON.stringify(attempts));
  assert.equal((await loadProfile(tabs[0], "restart")).stored.programCursorWeek, 1);
  const archived = await getDocs(collection(tabs[0], "workouts/restart/sessionHistory"));
  assert.equal(archived.size, 1);
  assert.deepEqual(archived.docs[0].data(), { ...history, supersededAt: restart.supersededAt });
  assert.equal((await getDoc(doc(tabs[0], live))).exists(), false);
  assert.equal((await commitProgramJump(restart, tabs[1])).noop, true);
  await no(deleteDoc(archived.docs[0].ref));
  const restore = writeBatch(tabs[0]);
  restore.set(doc(tabs[0], live), history);
  restore.delete(archived.docs[0].ref);
  await yes(restore.commit());
  assert.deepEqual((await getDoc(doc(tabs[0], live))).data(), history);
  const kg = structuredClone(history);
  kg.weightUnit = "kg";
  kg.segments[1].exercises[0].sets[0].weight = "62.50";
  await setDoc(doc(a, "workouts/a/sessions/week2_push_d0"), kg);
  const reopened = await loadDay(a, "a", history, history.originalSegments, "lb");
  assert.equal(reopened.unit, "kg");
  assert.equal(reopened.segments[1].exercises[0].sets[0].weight, "62.50");
  const { sessionWriter } = requireSdk("../src/stores/saveSession.ts");
  const save = sessionWriter(a, "a", history, reopened.saved);
  const stale = sessionWriter(a, "a", history, reopened.saved);
  const edit = { segments: reopened.segments, weightUnit: "kg", originalSegments: null };
  edit.segments[1].exercises[0].sets[0].completed = false;
  await save(edit);
  const changed = await loadDay(a, "a", history, history.originalSegments);
  assert.equal(changed.saved.finishedAt, null);
  assert.equal(changed.saved.originalSegments, null);
  assert.equal(changed.saved.loggedOnDevice, "pixel-8");
  assert.deepEqual(changed.saved.exercises, history.exercises);
  assert.deepEqual(changed.saved.declinedMovements, history.declinedMovements);
  await assert.rejects(stale(edit), /Reopen/);
  edit.segments[1].exercises[0].sets[0].completed = true;
  const finished = await save(edit);
  assert.equal(finished.justFinished, true);
  assert.equal((await loadDay(a, "a", history, history.originalSegments)).saved.finishedAt, finished.finishedAt);
  const user = doc(a, "users/a");
  for (const key of billingFields) await no(setDoc(user, { [key]: "fake" }));
  await yes(setDoc(user, { name: "Pat" }));
  await db.doc("users/a").update(Object.fromEntries(billingFields.map(k => [k, "server"])));
  for (const key of billingFields) {
    await no(updateDoc(user, { [key]: "fake" }));
    await no(updateDoc(user, { [key]: deleteField() }));
    await assert.rejects(patchProfile(a, "a", { [key]: "fake" }), /Billing/);
  }
  await no(setDoc(user, { name: "replacement" }));
  await no(deleteDoc(user));
  await no(getDocs(collection(a, "users")));
  await no(getDoc(doc(b, "users/a")));
  await no(setDoc(doc(b, "users/a"), { name: "other" }));
  await no(getDoc(doc(guest, "users/a")));

  for (const path of ["workouts/a/sessions/week2_push_d0", "workouts/a/sessionHistory/pass",
    "workouts/a/meta/prs", "longevity_tests/a/sessions/test", "gamification/a", "chats/a", "chats/a/conversations/id"]) {
    await yes(setDoc(doc(a, path), { value: 1 }));
    await yes(getDoc(doc(a, path)));
    for (const stranger of [b, guest]) {
      await no(setDoc(doc(stranger, path), { value: 2 }));
      await no(getDoc(doc(stranger, path)));
    }
  }
  await yes(getDocs(collection(a, "workouts/a/sessions")));
  await no(getDocs(collection(b, "workouts/a/sessions")));
  await no(setDoc(doc(a, "workouts/a/sessions/invalid"), {}));
  await yes(deleteDoc(doc(a, "workouts/a/sessions/week2_push_d0")));
  for (const path of ["community_members/a", "community_posts/post"]) {
    const data = { uid: "a", reactions: {}, text: "Test" };
    await yes(setDoc(doc(a, path), data));
    await yes(getDoc(doc(b, path)));
    await no(getDoc(doc(guest, path)));
    await no(updateDoc(doc(b, path), { text: "overwrite" }));
  }
  await yes(updateDoc(doc(b, "community_posts/post"), { "reactions.fire": increment(1) }));
  await no(updateDoc(doc(b, "community_posts/post"), { "reactions.fire": increment(2) }));
  await yes(setDoc(doc(a, "feedback/one"), { uid: "a", text: "check", status: "open" }));
  await no(setDoc(doc(b, "feedback/two"), { uid: "a", text: "check", status: "open" }));
  await no(getDoc(doc(a, "feedback/one")));
  await yes(setDoc(doc(guest, "leads/l"), { email: "a@example.com", source: "test" }));
  await no(getDoc(doc(guest, "leads/l")));
  await no(setDoc(doc(guest, "leads/l"), { email: "b@example.com", source: "test" }));
  for (const path of ["messages", "stripeEvents", "funnel_events", "snapshot_handoffs", "unknown"]) {
    await db.doc(path + "/x").set({ check: true });
    for (const client of [a, guest]) {
      await no(getDoc(doc(client, path + "/x")));
      await no(setDoc(doc(client, path + "/y"), { check: true }));
    }
  }
  console.log("Auth, profile round trips, billing and Firestore path matrix passed.");
} finally {
  await env.cleanup();
  await localAdmin().db.terminate();
}
