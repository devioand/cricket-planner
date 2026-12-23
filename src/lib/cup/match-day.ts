// Everything the match screen needs to know, worked out from the saved match.
// Pure, so the rules are tested without a page.

import { oversToBalls, ballsToOvers } from "@/contexts/tournament-context/algorithms/cricket-stats";
import type {
  InningsScore,
  Match,
  PlayoffSlot,
  TournamentState,
} from "@/contexts/tournament-context/types";
import { teamLabel } from "@/lib/teams";

export const TBD = "TBD";

export interface Score {
  runs: number;
  wickets: number;
  overs: number; // cricket notation, 1.3 = one over and three balls
}

export type Ball =
  | { kind: "runs"; runs: number }
  | { kind: "wicket" }
  | { kind: "wide" }
  | { kind: "no-ball" };

export const EMPTY_SCORE: Score = { runs: 0, wickets: 0, overs: 0 };

/** What one ball does to a score. Wides and no balls add a run, not a ball. */
export function addBall(score: Score, ball: Ball): Score {
  if (ball.kind === "wide" || ball.kind === "no-ball")
    return { ...score, runs: score.runs + 1 };
  return {
    runs: score.runs + (ball.kind === "runs" ? ball.runs : 0),
    wickets: score.wickets + (ball.kind === "wicket" ? 1 : 0),
    overs: ballsToOvers(oversToBalls(score.overs) + 1),
  };
}

export const ballLabel = (b: Ball) =>
  b.kind === "runs" ? String(b.runs) : { wicket: "W", wide: "Wd", "no-ball": "Nb" }[b.kind];

// ── The list of matches ──────────────────────────────────────────────────────

/** Play order: the group stage, then the playoffs. Games a won series skipped are left out. */
export function orderedMatches(state: TournamentState): Match[] {
  const open = state.matches.filter((m) => m.status !== "cancelled");
  return [
    ...open.filter((m) => !m.isPlayoff).sort((a, b) => a.round - b.round),
    ...open.filter((m) => m.isPlayoff),
  ];
}

export const isReady = (m: Match) => m.team1 !== TBD && m.team2 !== TBD;

/** The match being played, or null. */
export const currentMatch = (state: TournamentState) =>
  orderedMatches(state).find((m) => m.status === "in-progress") ?? null;

/** The match to play next: the one under way, else the first with both sides known. */
export const nextMatch = (state: TournamentState) =>
  currentMatch(state) ??
  orderedMatches(state).find((m) => m.status === "scheduled" && isReady(m)) ??
  null;

export function matchName(state: TournamentState, match: Match): string {
  if (match.isPlayoff) return match.label ?? "Playoff";
  const group = orderedMatches(state).filter((m) => !m.isPlayoff);
  const n = group.findIndex((m) => m.id === match.id) + 1;
  if (state.algorithm !== "series") return `Match ${n} of ${group.length}`;
  return n > state.seriesBestOf ? "Decider" : `Game ${n}`;
}

/** Who will fill an empty playoff place, in words: "1st in the table". */
export function sideText(state: TournamentState, match: Match, side: 1 | 2): string {
  const team = side === 1 ? match.team1 : match.team2;
  if (team !== TBD) return teamLabel(team);
  const specs = state.playoffConfig?.matches ?? [];
  const spec = specs.find((s) => s.id === match.id);
  const slot: PlayoffSlot | undefined = side === 1 ? spec?.slot1 : spec?.slot2;
  if (!slot) return "To be decided";
  if (slot.kind === "seed") return `${ordinal(slot.seed)} in the table`;
  const from = specs.find((s) => s.id === slot.matchId)?.label ?? "earlier match";
  return `${slot.kind === "winnerOf" ? "Winner" : "Loser"} of ${from}`;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

// ── One match ────────────────────────────────────────────────────────────────

/** Whether `team1` bats first. Before a toss it is taken to. */
export function team1BatsFirst(m: Match): boolean {
  if (!m.toss) return true;
  return (m.toss.tossWinner === m.team1) === (m.toss.decision === "bat");
}

export function battingTeams(m: Match): [first: string, second: string] {
  return team1BatsFirst(m) ? [m.team1, m.team2] : [m.team2, m.team1];
}

/** The innings in the order they were batted. */
export function inningsOf(m: Match): [InningsScore | null, InningsScore | null] {
  const { team1Innings = null, team2Innings = null } = m.result ?? {};
  return team1BatsFirst(m) ? [team1Innings, team2Innings] : [team2Innings, team1Innings];
}

export type InningsEnd = "all-out" | "overs" | "target";

export interface MatchView {
  phase: "toss" | "first" | "second" | "done";
  batting: string;
  bowling: string;
  /** The batting side is `team1` of the match. */
  battingIsTeam1: boolean;
  score: Score;
  firstTotal: number | null; // set once the chase is on
  target: number | null;
  runsNeeded: number | null;
  ballsLeft: number;
  wicketsLeft: number;
  /** Why this innings can't go on, or null while it can. */
  over: InningsEnd | null;
}

export function viewMatch(m: Match): MatchView {
  const [one, two] = battingTeams(m);
  const [firstInnings, secondInnings] = inningsOf(m);
  const second = !!m.secondInningsStarted;
  const score = (second ? secondInnings : firstInnings) ?? EMPTY_SCORE;
  const maxWickets = m.maxWickets || 10;
  const firstTotal = second ? (firstInnings?.runs ?? 0) : null;
  const target = firstTotal === null ? null : firstTotal + 1;
  const ballsLeft = Math.max(0, m.overs * 6 - oversToBalls(score.overs));
  // A negative total is possible where a wicket costs runs, so a chase of one
  // only counts as won once a ball has been faced.
  const started = score.overs > 0 || score.wickets > 0 || score.runs !== 0;
  const over: InningsEnd | null =
    target !== null && started && score.runs >= target
      ? "target"
      : score.wickets >= maxWickets
        ? "all-out"
        : ballsLeft === 0
          ? "overs"
          : null;
  return {
    phase: m.status === "completed" ? "done" : !m.toss ? "toss" : second ? "second" : "first",
    batting: second ? two : one,
    bowling: second ? one : two,
    battingIsTeam1: team1BatsFirst(m) !== second,
    score: { runs: score.runs, wickets: score.wickets, overs: score.overs },
    firstTotal,
    target,
    runsNeeded: target === null ? null : Math.max(0, target - score.runs),
    ballsLeft,
    wicketsLeft: Math.max(0, maxWickets - score.wickets),
    over,
  };
}

/** How the match stands if it ended now: the winner, or null when level. */
export function outcome(m: Match): { winner: string | null; line: string } {
  const [one, two] = battingTeams(m);
  const [a, b] = inningsOf(m);
  const diff = (a?.runs ?? 0) - (b?.runs ?? 0);
  if (diff === 0) return { winner: null, line: "Scores are level" };
  const winner = diff > 0 ? one : two;
  const left = Math.max(0, (m.maxWickets || 10) - (b?.wickets ?? 0));
  return {
    winner,
    line: wonLine(winner, diff > 0 ? diff : left, diff > 0 ? "runs" : "wickets"),
  };
}

const wonLine = (team: string, margin: number, type: "runs" | "wickets") =>
  `${teamLabel(team)} ${team.includes(" + ") ? "win" : "wins"} by ${margin} ${
    margin === 1 ? type.slice(0, -1) : type
  }`;

/** The result of a finished match in one line. */
export function resultLine(m: Match): string {
  const r = m.result;
  if (m.status !== "completed" || !r) return "";
  if (r.isNoResult) return "Not played, 1 point each";
  if (!r.winner) return "Match tied";
  if (!r.margin) return `Tied, ${teamLabel(r.winner)} won the tie-break`;
  return wonLine(r.winner, r.margin, r.marginType ?? "runs");
}

export const scoreText = (s: Pick<Score, "runs" | "wickets"> | null | undefined) =>
  s ? `${s.runs}/${s.wickets}` : "–";

/** Balls of the over being bowled, oldest first. */
export function thisOver(m: Match): string[] {
  const log = (m.balls ?? []).filter((b) => b.second === !!m.secondInningsStarted);
  let from = 0;
  // An over starts at the first ball bowled from a whole number of overs.
  log.forEach((b, i) => {
    const wholeOver = Number.isInteger(b.before.overs);
    const newOver = wholeOver && (i === 0 || log[i - 1].before.overs !== b.before.overs);
    if (newOver) from = i;
  });
  return log.slice(from).map((b) => b.label);
}
