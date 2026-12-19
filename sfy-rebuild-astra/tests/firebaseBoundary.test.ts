import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { requireLocalFirebase, assertTestEnvironment } from "@/server/environment";
import { localFirebase } from "@/lib/firebase";
import { verifiedMember } from "@/server/identity";
import { billingFields } from "@/stores/profile";

const local = { FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" };

it("cannot initialize external services or trust a caller-supplied member ID", async () => {
  expect(() => localFirebase()).toThrow(/emulator/);
  expect(() => requireLocalFirebase({})).toThrow();
  expect(() => requireLocalFirebase(local)).not.toThrow();
  expect(() => assertTestEnvironment(local)).not.toThrow();
  expect(() => requireLocalFirebase({ ...local, GCLOUD_PROJECT: "another-project" })).toThrow();
  for (const name of Object.keys(local)) {
    const unsafe = { ...local, [name]: "other.example.org:8080" };
    expect(() => requireLocalFirebase(unsafe)).toThrow();
    expect(() => assertTestEnvironment(unsafe)).toThrow();
  }
  expect(await verifiedMember(new Request("http://localhost", { headers: { uid: "admin" } }))).toBeNull();
});

it("pins all server-owned profile fields and both funnel indexes", () => {
  expect(billingFields).toEqual(["subscriptionStatus", "subscriptionPlan", "stripeCustomerId", "trialEndsAt", "currentPeriodEnd"]);
  const { indexes } = JSON.parse(readFileSync("firestore.indexes.json", "utf8"));
  expect(indexes).toEqual(["source", "event"].map(fieldPath => ({
    collectionGroup: "funnel_events", queryScope: "COLLECTION", fields: [
      { fieldPath, order: "ASCENDING" }, { fieldPath: "ts", order: "ASCENDING" },
    ],
  })));
});
