// All-time history and records for Hold the Cup and Settle the Score. A team's
// win belongs to every player in it. Pure derivations over finished games:
// nothing here is ever stored, so it can't drift.

import type { MatchGame } from "@/lib/games";
import { playerKey } from "@/lib/hold-the-crease/records";
import { joinNames } from "@/lib/teams";

export interface PlayedTeam {
  name: string;
  members: string[];
}

export interface PlayedMatch {
  team1: string;
  team2: string;
  winner: string | null; // null for a tie or a match that wasn't played
  played: boolean;
  runs1: number | null;
  runs2: number | null;
  marginRuns: number | null; // only for a win by runs
}

/** A finished game, as records need it. */
export interface PlayedGame {
  id: string;
  kind: MatchGame;
  name: string;
  winner: string; // team name
  teams: PlayedTeam[];
  at: number; // epoch ms
  matches: PlayedMatch[];
}

export interface CupCareer {
  key: string;
  player: string; // most recent spelling
  games: number;
  titles: number;
  played: number; // matches
  won: number;
  lastAt: number;
}

export interface CupRecord {
  who: string;
  value: number;
  gameId: string;
}

export interface CupRecords {
  /** Winners of the most recent game. */
  reigning: { players: string[]; gameId: string; gameName: string; titlesInARow: number; at: number } | null;
  highestTotal: CupRecord | null;
  biggestWin: CupRecord | null; // runs
  mostTitles: CupRecord | null;
  careers: CupCareer[]; // titles, then matches won, then win rate
}

const players = (g: PlayedGame, team: string) =>
  g.teams.find((t) => t.name === team)?.members ?? [team];

export const championsOf = (g: PlayedGame) => players(g, g.winner);

export function deriveCupRecords(all: PlayedGame[]): CupRecords {
  // Oldest first, so on a tie whoever set the record first keeps it.
  const games = [...all].sort((a, b) => a.at - b.at);
  const careers = new Map<string, CupCareer>();
  let reigning: CupRecords["reigning"] = null;
  let highestTotal: CupRecord | null = null;
  let biggestWin: CupRecord | null = null;

  for (const g of games) {
    const who = (team: string) => joinNames(players(g, team));
    for (const team of g.teams) {
      const mine = g.matches.filter(
        (m) => m.played && (m.team1 === team.name || m.team2 === team.name),
      );
      for (const player of team.members) {
        const key = playerKey(player);
        const c = careers.get(key) ?? {
          key, player, games: 0, titles: 0, played: 0, won: 0, lastAt: 0,
        };
        c.player = player;
        c.games += 1;
        c.lastAt = g.at;
        if (team.name === g.winner) c.titles += 1;
        c.played += mine.length;
        c.won += mine.filter((m) => m.winner === team.name).length;
        careers.set(key, c);
      }
    }
    for (const m of g.matches) {
      for (const [team, runs] of [[m.team1, m.runs1], [m.team2, m.runs2]] as const)
        if (runs !== null && runs > (highestTotal?.value ?? 0))
          highestTotal = { who: who(team), value: runs, gameId: g.id };
      if (m.winner && (m.marginRuns ?? 0) > (biggestWin?.value ?? 0))
        biggestWin = { who: who(m.winner), value: m.marginRuns as number, gameId: g.id };
    }
    const champions = championsOf(g);
    const same: boolean =
      reigning !== null &&
      reigning.players.map(playerKey).sort().join() === champions.map(playerKey).sort().join();
    reigning = {
      players: champions,
      gameId: g.id,
      gameName: g.name,
      titlesInARow: same && reigning ? reigning.titlesInARow + 1 : 1,
      at: g.at,
    };
  }

  const rate = (c: CupCareer) => (c.played ? c.won / c.played : 0);
  const ranked = [...careers.values()].sort(
    (a, b) =>
      b.titles - a.titles || b.won - a.won || rate(b) - rate(a) ||
      a.player.localeCompare(b.player),
  );
  const top = ranked[0];
  return {
    reigning,
    highestTotal,
    biggestWin,
    mostTitles: top?.titles
      ? {
          who: top.player,
          value: top.titles,
          gameId: [...games].reverse().find((g) =>
            championsOf(g).some((p) => playerKey(p) === top.key),
          )?.id as string,
        }
      : null,
    careers: ranked,
  };
}
