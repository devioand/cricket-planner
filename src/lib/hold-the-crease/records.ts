// All-time history and records across finished games. Pure derivations over the
// saved innings logs: nothing here is ever stored, so it can't drift.

import { deriveView, inningsMs, runsOf } from "./engine";
import type { CreaseSession } from "./types";

export const isFinished = (s: CreaseSession) =>
  s.innings.length >= s.rounds * s.players.length &&
  s.innings.every((i) => i.endedAt !== null);

/** When the last innings ended (epoch ms); 0 if nothing has been played. */
export const finishedAt = (s: CreaseSession) =>
  s.innings.reduce((latest, i) => Math.max(latest, i.endedAt ?? 0), 0);

/** The same person typed "ali" one week and "Ali" the next: count them once. */
export const playerKey = (name: string) => name.trim().toLowerCase();

export interface CreaseCareer {
  key: string;
  player: string; // most recent spelling
  games: number;
  titles: number; // shared titles count for everyone who shares them
  innings: number;
  timeMs: number;
  runs: number;
  balls: number;
  bestMs: number;
  carried: number;
}

export interface RecordHolder {
  player: string;
  value: number;
  gameId: string;
}

export interface CreaseRecords {
  /** Winner(s) of the most recent game. */
  reigning: { players: string[]; gameId: string; defences: number } | null;
  longestStay: RecordHolder | null; // ms, one innings
  biggestTotal: RecordHolder | null; // ms, time at the crease in one game
  mostRuns: RecordHolder | null; // one innings
  quickestOut: RecordHolder | null; // ms
  careers: CreaseCareer[]; // titles, then best stay, then total time
}

export function winnersOf(s: CreaseSession): string[] {
  const v = deriveView(s, 0);
  return v.champion ? [v.champion, ...v.coChampions] : [];
}

export function deriveRecords(sessions: CreaseSession[]): CreaseRecords {
  // Oldest first, so on a tie the player who set the record first keeps it.
  const games = sessions
    .filter(isFinished)
    .sort((a, b) => finishedAt(a) - finishedAt(b));

  const careers = new Map<string, CreaseCareer>();
  let longestStay: RecordHolder | null = null;
  let biggestTotal: RecordHolder | null = null;
  let mostRuns: RecordHolder | null = null;
  let quickestOut: RecordHolder | null = null;

  for (const g of games) {
    const winners = new Set(winnersOf(g));
    for (const row of deriveView(g, 0).standings) {
      const key = playerKey(row.player);
      const c = careers.get(key) ?? {
        key, player: row.player, games: 0, titles: 0, innings: 0,
        timeMs: 0, runs: 0, balls: 0, bestMs: 0, carried: 0,
      };
      c.player = row.player;
      c.games += 1;
      if (winners.has(row.player)) c.titles += 1;
      c.innings += row.inningsPlayed;
      c.timeMs += row.timeMs;
      c.runs += row.runs;
      c.balls += row.balls;
      c.bestMs = Math.max(c.bestMs, row.bestInningsMs);
      careers.set(key, c);
      if (row.timeMs > (biggestTotal?.value ?? 0))
        biggestTotal = { player: row.player, value: row.timeMs, gameId: g.id };
    }
    for (const inn of g.innings) {
      const ms = inningsMs(g, inn, 0);
      const runs = runsOf(inn);
      if (ms > (longestStay?.value ?? 0))
        longestStay = { player: inn.player, value: ms, gameId: g.id };
      if (runs > (mostRuns?.value ?? 0))
        mostRuns = { player: inn.player, value: runs, gameId: g.id };
      if (inn.carriedBat) careers.get(playerKey(inn.player))!.carried += 1;
      else if (!quickestOut || ms < quickestOut.value)
        quickestOut = { player: inn.player, value: ms, gameId: g.id };
    }
  }

  const last = games[games.length - 1];
  let reigning: CreaseRecords["reigning"] = null;
  if (last) {
    const players = winnersOf(last);
    // Consecutive earlier games won by the same (sole) champion.
    let defences = 0;
    if (players.length === 1) {
      for (let i = games.length - 2; i >= 0; i--) {
        const w = winnersOf(games[i]);
        if (w.length !== 1 || playerKey(w[0]) !== playerKey(players[0])) break;
        defences += 1;
      }
    }
    reigning = { players, gameId: last.id, defences };
  }

  return {
    reigning, longestStay, biggestTotal, mostRuns, quickestOut,
    careers: [...careers.values()].sort(
      (a, b) =>
        b.titles - a.titles || b.bestMs - a.bestMs || b.timeMs - a.timeMs ||
        a.player.localeCompare(b.player),
    ),
  };
}

export type BrokenRecord = "longest-stay" | "biggest-total" | "most-runs";

/** Which all-time records `game` broke, given the games played before it. */
export function brokenRecords(game: CreaseSession, others: CreaseSession[]): BrokenRecord[] {
  const end = finishedAt(game);
  const before = others.filter(
    (g) => g.id !== game.id && isFinished(g) && finishedAt(g) < end,
  );
  if (!isFinished(game) || before.length === 0) return []; // a first game sets, not breaks
  const old = deriveRecords(before);
  const now = deriveRecords([game]);
  const beat = (a: RecordHolder | null, b: RecordHolder | null) =>
    !!a && a.value > (b?.value ?? 0);
  const out: BrokenRecord[] = [];
  if (beat(now.longestStay, old.longestStay)) out.push("longest-stay");
  if (beat(now.biggestTotal, old.biggestTotal)) out.push("biggest-total");
  if (beat(now.mostRuns, old.mostRuns)) out.push("most-runs");
  return out;
}
