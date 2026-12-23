// All-time history and records across decided belt games. Pure derivations over
// the saved result logs: nothing here is ever stored, so it can't drift.

import { playerKey } from "@/lib/hold-the-crease/records";
import { deriveView, guaranteedChampion } from "./engine";
import type { BeltSession } from "./types";

/** The winner, including one who can no longer be caught before the cap. */
export const championOf = (s: BeltSession) => guaranteedChampion(s);
export const isFinished = (s: BeltSession) => championOf(s) !== null;

/** When the last result went in (epoch ms). */
export const finishedAt = (s: BeltSession) =>
  s.results[s.results.length - 1]?.at ?? Date.parse(s.createdAt);

export interface Reign {
  player: string;
  beat: string[]; // in order; its length is the number of wins in a row
  tookFrom: string | null; // who held a won belt before; null for the opening reign
}

/** The game told as a list of reigns. */
export function deriveReigns(s: BeltSession): Reign[] {
  const out: Reign[] = [];
  for (const r of s.results) {
    const now = out[out.length - 1];
    if (now?.player === r.winner) now.beat.push(r.loser);
    else out.push({ player: r.winner, beat: [r.loser], tookFrom: now?.player ?? null });
  }
  return out;
}

export interface BeltCareer {
  key: string;
  player: string; // most recent spelling
  games: number;
  titles: number;
  wins: number;
  losses: number;
  bestReign: number;
  takeovers: number; // times they beat a reigning holder
}

export interface RecordHolder {
  player: string;
  value: number;
  gameId: string;
}

export interface BeltRecords {
  /** Champion of the most recent game: the current holder of the belt. */
  reigning: { player: string; gameId: string; titlesInARow: number; at: number } | null;
  longestReign: RecordHolder | null; // wins in a row in one game
  mostWins: RecordHolder | null; // in one game
  titlesInARow: RecordHolder | null; // consecutive games won; 2 or more
  mostTakeovers: { player: string; value: number } | null; // career
  careers: BeltCareer[]; // titles, then wins, then best reign
}

export function deriveRecords(sessions: BeltSession[]): BeltRecords {
  // Oldest first, so on a tie the player who set the record first keeps it.
  const games = sessions
    .filter(isFinished)
    .sort((a, b) => finishedAt(a) - finishedAt(b));

  const careers = new Map<string, BeltCareer>();
  let reigning: BeltRecords["reigning"] = null;
  let longestReign: RecordHolder | null = null;
  let mostWins: RecordHolder | null = null;
  let titlesInARow: RecordHolder | null = null;

  for (const g of games) {
    const champion = championOf(g) as string;
    const reigns = deriveReigns(g);
    for (const row of deriveView(g).standings) {
      const key = playerKey(row.player);
      const c = careers.get(key) ?? {
        key, player: row.player, games: 0, titles: 0, wins: 0, losses: 0,
        bestReign: 0, takeovers: 0,
      };
      c.player = row.player;
      c.games += 1;
      if (row.player === champion) c.titles += 1;
      c.wins += row.totalWins;
      c.losses += g.results.filter((r) => r.loser === row.player).length;
      c.bestReign = Math.max(c.bestReign, row.longestReign);
      c.takeovers += reigns.filter((r) => r.player === row.player && r.tookFrom).length;
      careers.set(key, c);
      if (row.longestReign > (longestReign?.value ?? 0))
        longestReign = { player: row.player, value: row.longestReign, gameId: g.id };
      if (row.totalWins > (mostWins?.value ?? 0))
        mostWins = { player: row.player, value: row.totalWins, gameId: g.id };
    }
    const run: number =
      reigning && playerKey(reigning.player) === playerKey(champion)
        ? reigning.titlesInARow + 1
        : 1;
    reigning = { player: champion, gameId: g.id, titlesInARow: run, at: finishedAt(g) };
    if (run > (titlesInARow?.value ?? 1))
      titlesInARow = { player: champion, value: run, gameId: g.id };
  }

  const ranked = [...careers.values()].sort(
    (a, b) =>
      b.titles - a.titles || b.wins - a.wins || b.bestReign - a.bestReign ||
      a.player.localeCompare(b.player),
  );
  const taker = ranked.reduce<BeltCareer | null>(
    (best, c) => (c.takeovers > (best?.takeovers ?? 0) ? c : best),
    null,
  );

  return {
    reigning, longestReign, mostWins, titlesInARow,
    mostTakeovers: taker && { player: taker.player, value: taker.takeovers },
    careers: ranked,
  };
}

export type BrokenRecord = "longest-reign" | "most-wins" | "titles-in-a-row";

/** Which all-time records `game` broke, given the games played before it. */
export function brokenRecords(game: BeltSession, others: BeltSession[]): BrokenRecord[] {
  const end = finishedAt(game);
  const before = others.filter(
    (g) => g.id !== game.id && isFinished(g) && finishedAt(g) < end,
  );
  if (!isFinished(game) || before.length === 0) return []; // a first game sets, not breaks
  const old = deriveRecords(before);
  const now = deriveRecords([...before, game]);
  const beat = (a: RecordHolder | null, b: RecordHolder | null) =>
    !!a && a.value > (b?.value ?? 0);
  const out: BrokenRecord[] = [];
  if (beat(now.longestReign, old.longestReign)) out.push("longest-reign");
  if (beat(now.mostWins, old.mostWins)) out.push("most-wins");
  if (beat(now.titlesInARow, old.titlesInARow)) out.push("titles-in-a-row");
  return out;
}
