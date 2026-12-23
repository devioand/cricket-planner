"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import * as repo from "@/lib/repositories/belt-repository";
import { parseSession } from "@/lib/hold-the-belt/parse";
import {
  brokenRecords,
  isFinished,
  type BrokenRecord,
} from "@/lib/hold-the-belt/records";
import type { BeltSession } from "@/lib/hold-the-belt/types";

// These never redirect: they run in the background at the ground, where an
// expired login must not pull someone away from their game.

/** Save a decided game to the account. Safe to call again for the same game. */
export async function saveBeltGameAction(
  input: unknown,
): Promise<{ ok: boolean; broken: BrokenRecord[] }> {
  const auth = await getSession();
  const session = parseSession(input);
  if (!auth || !session || !isFinished(session)) return { ok: false, broken: [] };
  const ok = await repo.saveBeltGame(auth.user.id, session);
  if (!ok) return { ok, broken: [] };
  revalidatePath("/belt");
  const all = await repo.listBeltGames(auth.user.id);
  return { ok, broken: brokenRecords(session, all) };
}

/** A saved game that isn't on this device (played on another phone). */
export async function getBeltGameAction(id: string): Promise<BeltSession | null> {
  const auth = await getSession();
  if (!auth || typeof id !== "string") return null;
  return repo.getBeltGame(auth.user.id, id);
}

export async function deleteBeltGameAction(id: string): Promise<{ ok: boolean }> {
  const auth = await getSession();
  if (!auth || typeof id !== "string") return { ok: false };
  await repo.deleteBeltGame(auth.user.id, id);
  revalidatePath("/belt");
  return { ok: true };
}
