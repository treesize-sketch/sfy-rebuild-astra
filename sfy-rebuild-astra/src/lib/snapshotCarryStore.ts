import {localAdmin} from "@/server/identity";
import {freshSnapshot} from "./snapshotCarry";
import { randomBytes } from "crypto";

import {
  SNAPSHOT_HANDOFF_COLLECTION,
  captureHandoffFields,
  handoffRecord,
  isSnapshotHandoffId,
  publicHandoff,
} from "./snapshotCarry";

export type SnapshotHandoffCapture = {
  age: number | null;
  score: number | null;
  weakArea: string | null;
};

export function newSnapshotHandoffId(): string {
  return randomBytes(18).toString("base64url");
}

export async function saveSnapshotHandoff(input: {
  age?: unknown;
  score?: unknown;
  weakArea?: unknown;
}): Promise<string | null> {
  const id = newSnapshotHandoffId();
  const record = handoffRecord(input);
  try {
    await localAdmin().db.collection(SNAPSHOT_HANDOFF_COLLECTION).doc(id).create(record);
    return id;
  } catch { return null; }
}

export async function readSnapshotHandoffForCapture(id: string): Promise<SnapshotHandoffCapture | null> {
  if (!isSnapshotHandoffId(id)) return null;
  try {
    const row = (await localAdmin().db.collection(SNAPSHOT_HANDOFF_COLLECTION).doc(id).get()).data();
    return freshSnapshot(row?.createdAt) ? captureHandoffFields(row) : null;
  } catch { return null; }
}

export async function readSnapshotHandoff(id: string) {
  const row = await readSnapshotHandoffForCapture(id);
  return row && publicHandoff(row);
}
