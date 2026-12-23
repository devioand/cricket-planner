// Everyone who has played, with what they have won in every game. Derived from
// finished games each time, so it always agrees with each game's own records.

import { deriveCupRecords, championsOf, type PlayedGame } from "@/lib/cup/records";
import { GAMES, type GameId } from "@/lib/games";
import { championOf, finishedAt as beltAt, isFinished as beltDone } from "@/lib/hold-the-belt/records";
import type { BeltSession } from "@/lib/hold-the-belt/types";
import { finishedAt, isFinished, playerKey, winnersOf } from "@/lib/hold-the-crease/records";
import type { CreaseSession } from "@/lib/hold-the-crease/types";
import { joinNames } from "@/lib/teams";

/** One finished game of any kind. */
export interface FinishedGame {
  id: string;
  game: GameId;
  name: string;
  href: string;
  at: number;
  players: string[];
  winners: string[];
}

export interface GameTally {
  played: number;
  titles: number;
}

export interface Person {
  key: string;
  name: string; // most recent spelling
  titles: number;
  played: number; // games of any kind
  byGame: Record<GameId, GameTally>;
  /** Cricket matches won and played inside cups and series. */
  matchesWon: number;
  matchesPlayed: number;
  wins: { id: string; name: string; game: GameId; href: string; at: number; with: string }[]; // latest first
  lastAt: number;
}

/** Latest first. */
export function finishedGames(
  played: PlayedGame[],
  crease: CreaseSession[],
  belts: BeltSession[],
): FinishedGame[] {
  return [
    ...played.map((g) => ({
      id: g.id,
      game: g.kind,
      name: g.name,
      href: `${GAMES[g.kind].path}/${g.id}`,
      at: g.at,
      players: g.teams.flatMap((t) => t.members),
      winners: championsOf(g),
    })),
    ...crease.filter(isFinished).map((g) => ({
      id: g.id,
      game: "crease" as const,
      name: GAMES.crease.name,
      href: `/crease/${g.id}`,
      at: finishedAt(g),
      players: g.players,
      winners: winnersOf(g),
    })),
    ...belts.filter(beltDone).map((g) => ({
      id: g.id,
      game: "belt" as const,
      name: GAMES.belt.name,
      href: `/belt/${g.id}`,
      at: beltAt(g),
      players: g.players,
      winners: [championOf(g) as string],
    })),
  ].sort((a, b) => b.at - a.at);
}

/** Most titles first, then most games. */
export function derivePeople(
  played: PlayedGame[],
  crease: CreaseSession[],
  belts: BeltSession[],
): Person[] {
  const people = new Map<string, Person>();
  for (const g of finishedGames(played, crease, belts)) {
    const winners = new Set(g.winners.map(playerKey));
    const seen = new Set<string>();
    for (const name of g.players) {
      const key = playerKey(name);
      if (seen.has(key)) continue;
      seen.add(key);
      const p = people.get(key) ?? {
        key, name, titles: 0, played: 0, matchesWon: 0, matchesPlayed: 0, wins: [], lastAt: g.at,
        byGame: {
          cup: { played: 0, titles: 0 }, score: { played: 0, titles: 0 },
          crease: { played: 0, titles: 0 }, belt: { played: 0, titles: 0 },
        },
      };
      p.played += 1;
      p.byGame[g.game].played += 1;
      if (winners.has(key)) {
        p.titles += 1;
        p.byGame[g.game].titles += 1;
        p.wins.push({
          id: g.id, name: g.name, game: g.game, href: g.href, at: g.at,
          with: joinNames(g.winners.filter((w) => playerKey(w) !== key)),
        });
      }
      people.set(key, p);
    }
  }
  for (const c of deriveCupRecords(played).careers) {
    const p = people.get(c.key);
    if (p) {
      p.matchesWon = c.won;
      p.matchesPlayed = c.played;
    }
  }
  return [...people.values()].sort(
    (a, b) => b.titles - a.titles || b.played - a.played || a.name.localeCompare(b.name),
  );
}
