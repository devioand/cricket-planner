// Hold the Crease — a local-first "time at the crease" format.
//
// 2–5 players each bat once per round while the others bowl. The clock runs
// while you're in; the most total time at the crease across all rounds wins.
// Everything is derived from timestamps (start, pauses, end), never from a
// ticking counter, so the clock survives a locked screen, a backgrounded tab or
// a reload at the ground. State is kept as an append-only innings log so the
// live view, standings and champion are pure derivations and undo is trivial.

export type HowOut =
  | "bowled"
  | "caught"
  | "run-out"
  | "lbw"
  | "hit-wicket"
  | "other";

/** A stoppage (lost ball, rain, argument). `to` is null while still paused. */
export interface CreasePause {
  from: number; // epoch ms
  to: number | null;
}

/** One player's turn at the crease. */
export interface CreaseInnings {
  player: string;
  round: number; // 1-based
  startedAt: number; // epoch ms
  pauses: CreasePause[];
  endedAt: number | null; // null while batting
  /** Runs off each ball faced, in order (0 = dot). Runs = sum, balls = length. */
  shots: number[];
  howOut: HowOut | null;
  /** True when the innings ended by reaching the time cap ("carried the bat"). */
  carriedBat: boolean;
}

/** The persisted session: config + append-only innings. */
export interface CreaseSession {
  id: string;
  name: string;
  players: string[];
  rounds: number; // 1–3
  /** Round-1 batting order (a shuffle of `players`). */
  order: string[];
  /** Max seconds for one innings; reaching it ends the innings. null = no cap. */
  capSeconds: number | null;
  /** Bonus seconds added per run (0 = off). Stops pure blocking from winning. */
  runBonusSeconds: number;
  /** From round 2, bat in reverse order of the table so the leader bats last. */
  leaderBatsLast: boolean;
  innings: CreaseInnings[];
  createdAt: string; // ISO
}

/** One player's running totals for the table. */
export interface CreaseStanding {
  player: string;
  /** Total score in ms: time at the crease plus any run bonus. */
  totalMs: number;
  /** Raw time at the crease in ms (no bonus). */
  timeMs: number;
  runs: number;
  balls: number;
  inningsPlayed: number;
  /** Best single innings time in ms. */
  bestInningsMs: number;
  isLeader: boolean;
}

export type CreasePhase =
  | "ready" // waiting for the next batter to start
  | "batting" // someone's at the crease
  | "done"; // every innings played

/** Derived, read-only view of the session at a moment in time (never stored). */
export interface CreaseView {
  phase: CreasePhase;
  round: number; // current (or last) round
  /** Batting order for the current round. */
  roundOrder: string[];
  /** Index within `roundOrder` of the current / next batter. */
  batterIndex: number;
  /** The batter at the crease (batting) or up next (ready); null when done. */
  batter: string | null;
  /** The live innings when batting. */
  current: CreaseInnings | null;
  /** The live innings' clock in ms (0 unless batting). */
  currentMs: number;
  /** The live innings' score in ms: clock plus run bonus (0 unless batting). */
  currentScoreMs: number;
  paused: boolean;
  standings: CreaseStanding[]; // leader first
  leader: CreaseStanding | null;
  /**
   * For the current / next batter: the innings score (ms) that draws them level
   * with the best of the others. Going past it takes the lead. null when no one
   * else has a score above theirs yet.
   */
  targetMs: number | null;
  /** The player whose total sets `targetMs`. */
  chasing: string | null;
  champion: string | null;
  /** Players level with the champion on every tiebreak (shared title). */
  coChampions: string[];
}

export interface CreaseAwards {
  mostRuns: { player: string; runs: number } | null;
  mostBalls: { player: string; balls: number } | null;
  longestStay: { player: string; ms: number } | null;
  quickestOut: { player: string; ms: number } | null;
  carriedBat: string[];
}
