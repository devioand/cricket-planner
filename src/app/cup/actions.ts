"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { preferredClubId } from "@/lib/clubs/active-club";
import { matchGameHref } from "@/lib/games";
import { getSession, requireUser } from "@/lib/session";
import {
  createGame,
  deleteTournament,
  saveTournamentState,
} from "@/lib/repositories/tournament-repository";
import type { TournamentState } from "@/contexts/tournament-context/types";

// Saving never redirects: it runs at the ground, where an expired login must
// not pull someone away from their match.

/**
 * Create the game with its fixtures, then go to it (or home, if it's for later).
 * Going there from here means the phone makes one trip, not two.
 */
export async function createGameAction(
  name: string,
  state: TournamentState,
  players: string[],
): Promise<void> {
  const user = await requireUser();
  const id = await createGame(user.id, name, state, players, await preferredClubId());
  revalidatePath("/", "layout");
  redirect(state.scheduledStart ? "/" : matchGameHref(state.algorithm, id), RedirectType.replace);
}

/** Save the whole game as it stands. Safe to repeat. */
export async function saveGameAction(
  id: string,
  state: TournamentState,
): Promise<{ savedAt: string | null }> {
  const auth = await getSession();
  if (!auth) return { savedAt: null };
  return { savedAt: await saveTournamentState(auth.user.id, id, state) };
}

/** Save the decided game. From then on it is read from the account only. */
export async function finishGameAction(
  id: string,
  state: TournamentState,
): Promise<{ ok: boolean }> {
  const auth = await getSession();
  if (!auth) return { ok: false };
  await saveTournamentState(auth.user.id, id, state, { finished: true });
  revalidatePath("/", "layout"); // the open page comes back as the saved game
  return { ok: true };
}

export async function deleteGameAction(id: string): Promise<{ ok: boolean }> {
  const auth = await getSession();
  if (!auth || typeof id !== "string") return { ok: false };
  await deleteTournament(auth.user.id, id);
  revalidatePath("/", "layout");
  return { ok: true };
}
