// Server-only helper: resolve the user's clubs + the "active" one. Which club is
// active is a per-user preference kept in a cookie; it falls back to the most
// recently updated club, so it always resolves to something sensible.

import { cookies } from "next/headers";
import { requireUser } from "@/lib/session";
import {
  listClubPlayers,
  listClubs,
  type ClubSummary,
  type ClubWithPlayers,
} from "@/lib/repositories/club-repository";

export const ACTIVE_CLUB_COOKIE = "active_club";

export interface ActiveClubData {
  userId: string;
  active: ClubWithPlayers | null;
  clubs: ClubSummary[];
}

/** The club picked on this device, if any. It may be deleted or not theirs. */
export async function preferredClubId(): Promise<string | null> {
  return (await cookies()).get(ACTIVE_CLUB_COOKIE)?.value ?? null;
}

export async function getActiveClub(): Promise<ActiveClubData> {
  const user = await requireUser();
  const [preferred, clubs] = await Promise.all([preferredClubId(), listClubs(user.id)]);
  const club = clubs.find((c) => c.id === preferred) ?? clubs[0];
  return {
    userId: user.id,
    active: club ? { ...club, players: await listClubPlayers(user.id, club.id) } : null,
    clubs,
  };
}
