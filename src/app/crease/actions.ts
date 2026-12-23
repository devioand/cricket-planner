"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import * as repo from "@/lib/repositories/crease-repository";
import { parseSession } from "@/lib/hold-the-crease/parse";
import {
  brokenRecords,
  isFinished,
  type BrokenRecord,
} from "@/lib/hold-the-crease/records";
import type { CreaseSession } from "@/lib/hold-the-crease/types";

// These never redirect: they run in the background at the ground, where an
// expired login must not pull someone away from their game.

/** Save a finished game to the account. Safe to call again for the same game. */
export async function saveCreaseGameAction(
  input: unknown,
): Promise<{ ok: boolean; broken: BrokenRecord[] }> {
  const auth = await getSession();
  const session = parseSession(input);
  if (!auth || !session || !isFinished(session)) return { ok: false, broken: [] };
  const ok = await repo.saveCreaseGame(auth.user.id, session);
  if (!ok) return { ok, broken: [] };
  revalidatePath("/crease");
  const all = await repo.listCreaseGames(auth.user.id);
  return { ok, broken: brokenRecords(session, all) };
}

/** A saved game that isn't on this device (played on another phone). */
export async function getCreaseGameAction(id: string): Promise<CreaseSession | null> {
  const auth = await getSession();
  if (!auth || typeof id !== "string") return null;
  return repo.getCreaseGame(auth.user.id, id);
}

export async function deleteCreaseGameAction(id: string): Promise<{ ok: boolean }> {
  const auth = await getSession();
  if (!auth || typeof id !== "string") return { ok: false };
  await repo.deleteCreaseGame(auth.user.id, id);
  revalidatePath("/crease");
  return { ok: true };
}
