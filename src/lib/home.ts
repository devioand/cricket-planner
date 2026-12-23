// What the home screen shows, worked out from saved games. Pure, so it's tested
// without a page or a database.

import { GAMES, matchGameHref, matchGameOf, type GameId } from "@/lib/games";
import { deriveView as deriveBelt } from "@/lib/hold-the-belt/engine";
import { isFinished as isBeltFinished } from "@/lib/hold-the-belt/records";
import type { BeltSession } from "@/lib/hold-the-belt/types";
import { isFinished } from "@/lib/hold-the-crease/records";
import type { CreaseSession } from "@/lib/hold-the-crease/types";
import type { TournamentSummary } from "@/lib/repositories/tournament-repository";
import { joinNames } from "@/lib/teams";

const DAY = 86_400_000;
/** A quick game left alone this long was abandoned, not paused. */
const QUICK_GAME_DAYS = 2;

export interface LiveGame {
  key: string;
  kind: GameId;
  title: string;
  detail: string;
  at: number; // epoch ms, for sorting
  href: string;
}

/** Cups and series split into those waiting for their day and those under way. */
export function splitTournaments(tournaments: TournamentSummary[], now: number) {
  const open = tournaments.filter((t) => t.status !== "completed");
  const isUpcoming = (t: TournamentSummary) =>
    !!t.scheduledStart && Date.parse(t.scheduledStart) > now;
  return {
    upcoming: open
      .filter(isUpcoming)
      .sort(
        (a, b) =>
          Date.parse(a.scheduledStart as string) - Date.parse(b.scheduledStart as string),
      ),
    ongoing: open.filter((t) => !isUpcoming(t)),
  };
}

/** Everything someone could be part-way through, most recent first. */
export function liveGames(
  ongoing: TournamentSummary[],
  crease: CreaseSession[],
  belts: BeltSession[],
  now: number,
): LiveGame[] {
  const recent = (iso: string) => now - Date.parse(iso) < QUICK_GAME_DAYS * DAY;
  return [
    ...ongoing.map((t) => ({
      key: t.id,
      kind: matchGameOf(t.algorithm),
      title: t.name,
      detail: t.teams.map((x) => joinNames(x.members)).join(", "),
      at: Date.parse(t.updatedAt),
      href: matchGameHref(t.algorithm, t.id),
    })),
    ...crease
      .filter((g) => !isFinished(g) && recent(g.createdAt))
      .map((g) => ({
        key: g.id,
        kind: "crease" as const,
        title: GAMES.crease.name,
        detail: g.players.join(", "),
        at: Date.parse(g.createdAt),
        href: `/crease/${g.id}`,
      })),
    ...belts
      .filter((b) => b.results.length > 0 && recent(b.createdAt) && !isBeltFinished(b))
      .map((b) => {
        const v = deriveBelt(b);
        return {
          key: b.id,
          kind: "belt" as const,
          title: GAMES.belt.name,
          detail: v.holder ? `${v.holder} has the belt` : b.players.join(", "),
          at: Date.parse(b.createdAt),
          href: `/belt/${b.id}`,
        };
      }),
  ].sort((a, b) => b.at - a.at);
}
