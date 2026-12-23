// Pure tournament state engine.
//
// These are framework-free transitions on `TournamentState` — the exact logic
// that used to live inside the React context, extracted so it can run inside
// server actions (and be unit-tested directly). No React, no browser APIs.

import type {
  TournamentState,
  Match,
  InningsScore,
  CricketTeamStats,
  CricketMatchResult,
  PlayoffConfig,
  PlayoffFormat,
  PlayoffSlot,
  SeriesBestOf,
  TossDecision,
  TournamentType,
} from "./types";
import {
  initializeTeamStats,
  updateTeamStatsAfterMatch,
  getTournamentStandings,
  oversToBalls,
  calculateRunRate,
  createSampleMatchResult,
} from "./algorithms/cricket-stats";
import {
  generateRoundRobinMatches,
  validateRoundRobinTeams,
} from "./algorithms/round-robin";
import {
  buildPlayoffConfig,
  generatePlayoffMatches,
  isRoundRobinComplete,
  resolvePlayoffDependencies,
  resolveSeedSlots,
} from "./algorithms/playoff-engine";
import {
  addDecider,
  generateSeriesMatches,
  getSeriesWinner,
  validateSeriesTeams,
} from "./algorithms/series";
import {
  generateTriSeriesMatches,
  validateTriSeriesTeams,
} from "./algorithms/tri-series";

import { addBall, ballLabel, team1BatsFirst, viewMatch, type Ball } from "@/lib/cup/match-day";

export const initialState: TournamentState = {
  algorithm: "round-robin",
  teams: [],
  maxOvers: 20,
  maxWickets: 10,
  matches: [],
  isGenerated: false,
  teamStats: {},
  phase: "setup",
  playoffFormat: "world-cup",
  playoffConfig: null,
  seriesBestOf: 3,
};

// ── Internal helpers (mirror the old reducer) ────────────────────────────────

function setMatches(state: TournamentState, matches: Match[]): TournamentState {
  return {
    ...state,
    matches,
    isGenerated: true,
    phase: matches.length > 0 ? "round-robin" : "setup",
  };
}

// ── Team + settings ──────────────────────────────────────────────────────────

export function addTeam(
  state: TournamentState,
  teamName: string,
): TournamentState {
  const name = teamName.trim();
  if (!name || state.teams.includes(name)) return state;

  return {
    ...state,
    teams: [...state.teams, name],
    teamStats: { ...state.teamStats, [name]: initializeTeamStats(name) },
    matches: [],
    isGenerated: false,
  };
}

export function removeTeam(
  state: TournamentState,
  teamName: string,
): TournamentState {
  if (!state.teams.includes(teamName)) return state;
  const teamStats = { ...state.teamStats };
  delete teamStats[teamName];

  return {
    ...state,
    teams: state.teams.filter((t) => t !== teamName),
    teamStats,
    matches: [],
    isGenerated: false,
  };
}

export function setMaxOvers(
  state: TournamentState,
  overs: number,
): TournamentState {
  if (overs < 1 || overs > 50) return state;
  return { ...state, maxOvers: overs };
}

export function setMaxWickets(
  state: TournamentState,
  wickets: number,
): TournamentState {
  if (wickets < 1 || wickets > 11) return state;
  return { ...state, maxWickets: wickets };
}

export function setPlayoffFormat(
  state: TournamentState,
  format: PlayoffFormat,
): TournamentState {
  return { ...state, playoffFormat: format };
}

export function setAlgorithm(
  state: TournamentState,
  algorithm: TournamentType,
): TournamentState {
  if (state.algorithm === algorithm) return state;
  return { ...state, algorithm };
}

export function setSeriesBestOf(
  state: TournamentState,
  bestOf: SeriesBestOf,
): TournamentState {
  if (bestOf !== 3 && bestOf !== 5 && bestOf !== 7) return state;
  return { ...state, seriesBestOf: bestOf };
}

export function setPlayoffConfig(
  state: TournamentState,
  config: PlayoffConfig | null,
): TournamentState {
  return { ...state, playoffConfig: config };
}

/**
 * Set (or clear) the planned "match night" window. Pass ISO strings, or
 * undefined for either bound to leave it unset. Returns the same reference when
 * nothing changes so `useSyncExternalStore` consumers don't re-render.
 */
export function setSchedule(
  state: TournamentState,
  start: string | undefined,
  end: string | undefined,
): TournamentState {
  const nextStart = start || undefined;
  const nextEnd = end || undefined;
  if (state.scheduledStart === nextStart && state.scheduledEnd === nextEnd) {
    return state;
  }
  return { ...state, scheduledStart: nextStart, scheduledEnd: nextEnd };
}

// ── Match generation ─────────────────────────────────────────────────────────

export function generateMatches(
  state: TournamentState,
  options: { legs?: 1 | 2 } = {},
): {
  state: TournamentState;
  success: boolean;
  errors?: string[];
} {
  const validation =
    state.algorithm === "series"
      ? validateSeriesTeams(state.teams)
      : state.algorithm === "tri-series"
        ? validateTriSeriesTeams(state.teams)
        : validateRoundRobinTeams(state.teams);
  if (!validation.valid) {
    return { state, success: false, errors: validation.errors };
  }

  try {
    switch (state.algorithm) {
      case "round-robin": {
        const opts = { maxOvers: state.maxOvers, maxWickets: state.maxWickets };

        // Special case: with exactly 2 teams there is no group stage — a single
        // final between the two teams decides the champion. Model it as a
        // final-only config so the winner logic and persistence stay uniform.
        if (state.teams.length === 2) {
          const config = buildPlayoffConfig("final-only", 2, null)!;
          const [final] = generatePlayoffMatches(config, opts);
          const finalMatch: Match = {
            ...final,
            team1: state.teams[0],
            team2: state.teams[1],
          };
          return {
            state: setMatches({ ...state, playoffConfig: config }, [finalMatch]),
            success: true,
          };
        }

        const roundRobinResult = generateRoundRobinMatches({
          teams: state.teams,
          maxOvers: state.maxOvers,
          maxWickets: state.maxWickets,
          legs: options.legs,
        });

        // Resolve the chosen format into a concrete playoff config, then create
        // all its matches up-front as TBD (populated as prerequisites complete).
        const config = buildPlayoffConfig(
          state.playoffFormat,
          state.teams.length,
          state.playoffConfig,
        );
        const playoffMatches = config
          ? generatePlayoffMatches(config, opts)
          : [];
        const allMatches: Match[] = [
          ...roundRobinResult.matches,
          ...playoffMatches,
        ];

        return {
          state: setMatches({ ...state, playoffConfig: config }, allMatches),
          success: true,
        };
      }
      case "series": {
        const matches = generateSeriesMatches({
          teams: state.teams as [string, string],
          bestOf: state.seriesBestOf,
          maxOvers: state.maxOvers,
          maxWickets: state.maxWickets,
        });
        return { state: setMatches(state, matches), success: true };
      }
      case "tri-series": {
        const opts = { maxOvers: state.maxOvers, maxWickets: state.maxWickets };
        const groupMatches = generateTriSeriesMatches({
          teams: state.teams as [string, string, string],
          maxOvers: state.maxOvers,
          maxWickets: state.maxWickets,
        });

        // The champion is always decided by a final between the top 2 — not
        // a wizard choice, so the playoff format/config are forced here
        // regardless of whatever was previously selected.
        const config = buildPlayoffConfig("final-only", 3, null)!;
        const finalMatches = generatePlayoffMatches(config, opts);

        return {
          state: setMatches(
            { ...state, playoffFormat: "final-only", playoffConfig: config },
            [...groupMatches, ...finalMatches],
          ),
          success: true,
        };
      }
      case "single-elimination":
      case "double-elimination":
      case "triple-elimination":
        return {
          state,
          success: false,
          errors: [`${state.algorithm} algorithm not yet implemented`],
        };
      default:
        return {
          state,
          success: false,
          errors: ["Unknown algorithm selected"],
        };
    }
  } catch {
    return {
      state,
      success: false,
      errors: ["Failed to generate matches. Please try again."],
    };
  }
}

// ── Match play ───────────────────────────────────────────────────────────────

export function startMatch(
  state: TournamentState,
  matchId: string,
): TournamentState {
  return {
    ...state,
    matches: state.matches.map((m) =>
      m.id === matchId ? { ...m, status: "in-progress" as const } : m,
    ),
  };
}

export function setMatchToss(
  state: TournamentState,
  matchId: string,
  tossWinner: string,
  decision: TossDecision,
): TournamentState {
  const match = state.matches.find((m) => m.id === matchId);
  if (!match) return state;

  const tossLoser = match.team1 === tossWinner ? match.team2 : match.team1;
  const toss = { tossWinner, decision, tossLoser };

  return {
    ...state,
    matches: state.matches.map((m) => (m.id === matchId ? { ...m, toss } : m)),
  };
}

/** Back to the toss, while nobody has batted yet. */
export function clearToss(state: TournamentState, matchId: string): TournamentState {
  const match = state.matches.find((m) => m.id === matchId);
  if (!match?.toss || match.result) return state;
  return {
    ...state,
    matches: state.matches.map((m) =>
      m.id === matchId ? { ...m, toss: undefined } : m,
    ),
  };
}

/** Mark the first innings as over (or, to undo that, as still going). */
export function setSecondInnings(
  state: TournamentState,
  matchId: string,
  started: boolean,
): TournamentState {
  return {
    ...state,
    matches: state.matches.map((m) =>
      m.id === matchId ? { ...m, secondInningsStarted: started } : m,
    ),
  };
}

/** Score one ball for the side batting. Does nothing once the innings is over. */
export function scoreBall(state: TournamentState, matchId: string, ball: Ball): TournamentState {
  const match = state.matches.find((m) => m.id === matchId);
  if (!match || match.status !== "in-progress" || !match.toss) return state;
  const view = viewMatch(match);
  if (view.over) return state;
  const next = updateSingleInnings(
    state, matchId, view.battingIsTeam1, addBall(view.score, ball),
  );
  const balls = [...(match.balls ?? []), { second: view.phase === "second", label: ballLabel(ball), before: view.score }];
  return {
    ...next,
    matches: next.matches.map((m) => (m.id === matchId ? { ...m, balls } : m)),
  };
}

/** Take back the last ball (or the last total typed in) of this innings. */
export function undoBall(state: TournamentState, matchId: string): TournamentState {
  const match = state.matches.find((m) => m.id === matchId);
  const last = match?.balls?.[match.balls.length - 1];
  if (!match || match.status !== "in-progress" || !last) return state;
  if (last.second !== !!match.secondInningsStarted) return state;
  const next = updateSingleInnings(
    state, matchId, viewMatch(match).battingIsTeam1, last.before,
  );
  const balls = match.balls?.slice(0, -1);
  return {
    ...next,
    matches: next.matches.map((m) => (m.id === matchId ? { ...m, balls } : m)),
  };
}

/** Type in a whole innings at once. Undo brings back the score before it. */
export function enterTotal(
  state: TournamentState,
  matchId: string,
  score: { runs: number; wickets: number; overs: number },
): TournamentState {
  const match = state.matches.find((m) => m.id === matchId);
  if (!match || match.status !== "in-progress" || !match.toss) return state;
  const view = viewMatch(match);
  const next = updateSingleInnings(state, matchId, view.battingIsTeam1, score);
  const balls = [...(match.balls ?? []), { second: view.phase === "second", label: "Total", before: view.score }];
  return {
    ...next,
    matches: next.matches.map((m) => (m.id === matchId ? { ...m, balls } : m)),
  };
}

export function updateSingleInnings(
  state: TournamentState,
  matchId: string,
  isTeam1: boolean,
  score: { runs: number; wickets: number; overs: number },
): TournamentState {
  const match = state.matches.find((m) => m.id === matchId);
  if (!match) return state;

  // Cricket-notation overs (e.g. 18.4 = 18 overs + 4 balls) isn't decimal —
  // the run rate must divide by true overs (balls / 6), not the notation
  // value itself, or it understates the rate.
  const ballsFaced = oversToBalls(score.overs);
  const innings: InningsScore = {
    teamName: isTeam1 ? match.team1 : match.team2,
    runs: score.runs,
    wickets: score.wickets,
    overs: score.overs,
    ballsFaced,
    isAllOut: score.wickets >= (match.maxWickets || 10),
    runRate: calculateRunRate(score.runs, ballsFaced / 6),
  };

  const matches = state.matches.map((m) => {
    if (m.id !== matchId) return m;
    const existingResult = m.result || {
      winner: "",
      loser: "",
      team1Innings: null as InningsScore | null,
      team2Innings: null as InningsScore | null,
      marginType: "runs" as const,
      margin: 0,
      matchType: "completed" as const,
    };
    // A total set by hand replaces that innings' balls: they no longer add up to it.
    const second = isTeam1 !== team1BatsFirst(m);
    const balls = m.balls?.filter((b) => b.second !== second);
    return isTeam1
      ? { ...m, balls, result: { ...existingResult, team1Innings: innings } }
      : { ...m, balls, result: { ...existingResult, team2Innings: innings } };
  });

  return { ...state, matches };
}

export interface CompleteMatchResult {
  state: TournamentState;
  nextMatchId?: string;
  complete: boolean;
  winner: string | null;
}

/**
 * `tieBreakWinner` settles level scores (a super over, a coin, whatever was
 * agreed): that side wins with a margin of 0. A knockout match can't end level,
 * so without one a tied playoff is left as it is.
 */
export function completeMatch(
  state: TournamentState,
  matchId: string,
  tieBreakWinner?: string,
): CompleteMatchResult {
  const noop: CompleteMatchResult = {
    state,
    complete: false,
    winner: getTournamentWinner(state),
  };

  const match = state.matches.find((m) => m.id === matchId);
  if (!match || !match.result) return noop;

  // Idempotent: never re-process an already-completed match (would otherwise
  // double-count team stats if the action is triggered twice).
  if (match.status === "completed") return noop;

  const { team1Innings, team2Innings } = match.result;
  if (!team1Innings || !team2Innings) return noop;

  // Who batted first — decided by the toss, falling back to team1 when unset
  // (e.g. dev sample results). The team batting first wins by runs; the chasing
  // team wins by wickets in hand.
  const team1BatsFirst = match.toss
    ? match.toss.decision === "bat"
      ? match.toss.tossWinner === match.team1
      : match.toss.tossWinner !== match.team1
    : true;
  const firstTeam = team1BatsFirst ? match.team1 : match.team2;
  const secondTeam = team1BatsFirst ? match.team2 : match.team1;
  const firstInnings = team1BatsFirst ? team1Innings : team2Innings;
  const secondInnings = team1BatsFirst ? team2Innings : team1Innings;
  const maxWickets = match.maxWickets || 10;

  let winner: string;
  let loser: string;
  let marginType: "runs" | "wickets";
  let margin: number;
  let isDraw = false;

  if (firstInnings.runs === secondInnings.runs) {
    const settled =
      tieBreakWinner === match.team1 || tieBreakWinner === match.team2;
    if (match.isPlayoff && !settled) return noop;
    if (settled) {
      winner = tieBreakWinner;
      loser = winner === match.team1 ? match.team2 : match.team1;
    } else {
      isDraw = true;
      winner = "";
      loser = "";
    }
    marginType = "runs";
    margin = 0;
  } else if (firstInnings.runs > secondInnings.runs) {
    winner = firstTeam;
    loser = secondTeam;
    marginType = "runs";
    margin = firstInnings.runs - secondInnings.runs;
  } else {
    winner = secondTeam;
    loser = firstTeam;
    marginType = "wickets";
    margin = maxWickets - secondInnings.wickets;
  }

  const completedResult = {
    ...match.result,
    winner,
    loser,
    marginType,
    margin,
    isDraw,
    matchType: "completed" as const,
  };

  const finalUpdatedMatches = state.matches.map((m) =>
    m.id === matchId
      ? { ...m, status: "completed" as const, result: completedResult }
      : m,
  );

  const finalUpdatedTeamStats: Record<string, CricketTeamStats> = {
    ...state.teamStats,
  };
  finalUpdatedTeamStats[match.team1] = updateTeamStatsAfterMatch(
    finalUpdatedTeamStats[match.team1],
    match,
    completedResult,
  );
  finalUpdatedTeamStats[match.team2] = updateTeamStatsAfterMatch(
    finalUpdatedTeamStats[match.team2],
    match,
    completedResult,
  );

  let matchesToSet = finalUpdatedMatches;
  const config = state.playoffConfig;
  if (config) {
    // A playoff match may have just completed → resolve any winner/loser slots
    // that now have a concrete team.
    matchesToSet = resolvePlayoffDependencies(matchesToSet, config).matches;

    // If this was the final group-stage match, seed the bracket from standings.
    const stateForCheck = {
      ...state,
      matches: matchesToSet,
      teamStats: finalUpdatedTeamStats,
    };
    if (isRoundRobinComplete(stateForCheck)) {
      const standings = getTournamentStandings(finalUpdatedTeamStats);
      matchesToSet = resolveSeedSlots(matchesToSet, config, standings).matches;
    }
  }

  const newState: TournamentState = settleSeries({
    ...state,
    matches: matchesToSet,
    teamStats: finalUpdatedTeamStats,
  });

  const nextMatchId = newState.matches.find((m) => m.status === "scheduled")?.id;
  const finalWinner = getTournamentWinner(newState);

  return {
    state: newState,
    nextMatchId,
    complete: finalWinner !== null,
    winner: finalWinner,
  };
}

/** Keep a series' list of games honest after a result. */
function settleSeries(state: TournamentState): TournamentState {
  if (state.algorithm !== "series" || state.teams.length !== 2) return state;
  const matches = addDecider(
    state.matches,
    state.teams as [string, string],
    state.seriesBestOf,
  );
  return cancelRemainingSeriesMatches(
    matches === state.matches ? state : { ...state, matches },
  );
}

/**
 * Once a series has been clinched, any game that isn't already completed
 * would never be finished — mark it cancelled so it drops out of the matches
 * list and the completed/total progress count. Covers "scheduled" AND
 * "in-progress" (e.g. the dev sample-results tool starts every remaining
 * match at once, or a user opens the toss on a later game before finishing
 * an earlier one). No-op for every other algorithm.
 */
function cancelRemainingSeriesMatches(state: TournamentState): TournamentState {
  if (state.algorithm !== "series" || getTournamentWinner(state) === null) {
    return state;
  }
  return {
    ...state,
    matches: state.matches.map((m) =>
      m.status === "scheduled" || m.status === "in-progress"
        ? { ...m, status: "cancelled" as const }
        : m,
    ),
  };
}

/**
 * Finish a match that wasn't played as a **no result** (abandoned / both teams
 * skipped). Both teams get 1 point, no runs/NRR impact. Group-stage only — a
 * playoff needs a winner to advance, so this is a no-op for playoff matches.
 */
export function completeMatchAsNoResult(
  state: TournamentState,
  matchId: string,
): CompleteMatchResult {
  const noop: CompleteMatchResult = {
    state,
    complete: false,
    winner: getTournamentWinner(state),
  };

  const match = state.matches.find((m) => m.id === matchId);
  if (!match || match.status === "completed" || match.isPlayoff) return noop;

  const result: CricketMatchResult = {
    winner: "",
    loser: "",
    isNoResult: true,
    isDraw: false,
    team1Innings: match.result?.team1Innings ?? null,
    team2Innings: match.result?.team2Innings ?? null,
    marginType: "runs",
    margin: 0,
    matchType: "no-result",
  };

  const updatedMatches = state.matches.map((m) =>
    m.id === matchId ? { ...m, status: "completed" as const, result } : m,
  );

  const updatedTeamStats: Record<string, CricketTeamStats> = {
    ...state.teamStats,
  };
  updatedTeamStats[match.team1] = updateTeamStatsAfterMatch(
    updatedTeamStats[match.team1],
    match,
    result,
  );
  updatedTeamStats[match.team2] = updateTeamStatsAfterMatch(
    updatedTeamStats[match.team2],
    match,
    result,
  );

  // Seed playoffs if this was the last group-stage match.
  let matchesToSet = updatedMatches;
  const config = state.playoffConfig;
  const stateForCheck = {
    ...state,
    matches: updatedMatches,
    teamStats: updatedTeamStats,
  };
  if (config && isRoundRobinComplete(stateForCheck)) {
    const standings = getTournamentStandings(updatedTeamStats);
    matchesToSet = resolveSeedSlots(updatedMatches, config, standings).matches;
  }

  const newState: TournamentState = settleSeries({
    ...state,
    matches: matchesToSet,
    teamStats: updatedTeamStats,
  });

  const finalWinner = getTournamentWinner(newState);
  return {
    state: newState,
    nextMatchId: newState.matches.find((m) => m.status === "scheduled")?.id,
    complete: finalWinner !== null,
    winner: finalWinner,
  };
}

/**
 * Why a finished match can't be reopened, or null when it can. Its result may
 * already have decided who is in a playoff that has since been started.
 */
export function reopenBlocked(state: TournamentState, matchId: string): string | null {
  const match = state.matches.find((m) => m.id === matchId);
  if (match?.status !== "completed") return "This match isn’t finished";
  const begun = dependentsOf(state, match).find((m) => m.status !== "scheduled");
  return begun ? `${begun.label ?? "The next match"} has already started` : null;
}

/** Playoff matches whose sides were decided by this match. */
function dependentsOf(state: TournamentState, match: Match): Match[] {
  if (!match.isPlayoff) return state.matches.filter((m) => m.isPlayoff);
  const specs = state.playoffConfig?.matches ?? [];
  const ids = new Set(
    specs
      .filter((s) =>
        [s.slot1, s.slot2].some((x) => x.kind !== "seed" && x.matchId === match.id),
      )
      .map((s) => s.id),
  );
  return state.matches.filter((m) => ids.has(m.id));
}

/**
 * Open a finished match again to correct its score. Everything its result had
 * decided is undone: the table, playoff places, and games a won series skipped.
 */
export function reopenMatch(state: TournamentState, matchId: string): TournamentState {
  if (reopenBlocked(state, matchId)) return state;
  const match = state.matches.find((m) => m.id === matchId) as Match;
  const dependents = new Set(dependentsOf(state, match).map((m) => m.id));
  const specs = new Map(state.playoffConfig?.matches.map((s) => [s.id, s]));

  const matches = state.matches
    // A decider only exists because the series was level. It is added back if needed.
    .filter(
      (m, i) =>
        state.algorithm !== "series" ||
        i < state.seriesBestOf ||
        m.id === matchId ||
        m.status === "completed",
    )
    .map((m): Match => {
      if (m.id === matchId) {
        const { team1Innings = null, team2Innings = null } = m.result ?? {};
        const played = team1Innings || team2Innings;
        return {
          ...m,
          status: "in-progress",
          result: played
            ? { winner: "", loser: "", team1Innings, team2Innings, marginType: "runs", margin: 0, matchType: "completed" }
            : undefined,
        };
      }
      if (m.status === "cancelled") return { ...m, status: "scheduled" };
      if (!dependents.has(m.id)) return m;
      const spec = specs.get(m.id);
      const undone = (slot?: PlayoffSlot) =>
        !!slot && (match.isPlayoff ? slot.kind !== "seed" && slot.matchId === matchId : true);
      return {
        ...m,
        team1: undone(spec?.slot1) ? "TBD" : m.team1,
        team2: undone(spec?.slot2) ? "TBD" : m.team2,
      };
    });

  const teamStats = Object.fromEntries(state.teams.map((t) => [t, initializeTeamStats(t)]));
  for (const m of matches) {
    if (m.status !== "completed" || !m.result) continue;
    for (const t of [m.team1, m.team2])
      if (teamStats[t]) teamStats[t] = updateTeamStatsAfterMatch(teamStats[t], m, m.result);
  }
  return { ...state, matches, teamStats };
}

/**
 * Set both innings of a match at once (keeps status "in-progress"). Used by the
 * dev sample-results helper and by tests.
 */
export function simulateMatchResult(
  state: TournamentState,
  matchId: string,
  team1Score: { runs: number; wickets: number; overs: number },
  team2Score: { runs: number; wickets: number; overs: number },
): TournamentState {
  const match = state.matches.find((m) => m.id === matchId);
  if (!match) return state;

  const matchResult = createSampleMatchResult(
    match.team1,
    match.team2,
    team1Score.runs,
    team1Score.wickets,
    team1Score.overs,
    team2Score.runs,
    team2Score.wickets,
    team2Score.overs,
    match.overs,
  );

  return {
    ...state,
    matches: state.matches.map((m) =>
      m.id === matchId
        ? { ...m, status: "in-progress" as const, result: matchResult }
        : m,
    ),
  };
}

/** Dev-only: fill scheduled, non-TBD matches with random in-progress scores. */
export function generateSampleResults(state: TournamentState): TournamentState {
  let next = state;
  const scheduled = state.matches.filter(
    (m) => m.status === "scheduled" && m.team1 !== "TBD" && m.team2 !== "TBD",
  );

  for (const match of scheduled) {
    const team1Runs = Math.floor(Math.random() * 100) + 100;
    const team1Wickets = Math.floor(Math.random() * 10) + 1;
    const team1Overs = match.overs - Math.random() * 10;
    const difference = Math.floor(Math.random() * 40) - 20;
    const team2Runs = Math.max(50, team1Runs + difference);
    const team2Wickets = Math.floor(Math.random() * 10) + 1;
    const team2Overs = match.overs - Math.random() * 15;

    next = simulateMatchResult(
      next,
      match.id,
      { runs: team1Runs, wickets: team1Wickets, overs: team1Overs },
      { runs: team2Runs, wickets: team2Wickets, overs: team2Overs },
    );
  }

  return next;
}

// ── Derived ──────────────────────────────────────────────────────────────────

export function getTournamentWinner(state: TournamentState): string | null {
  // A series has no table and no playoffs — the champion is whoever reaches a
  // winning majority of games first.
  if (state.algorithm === "series") {
    if (state.teams.length !== 2) return null;
    return getSeriesWinner(
      state.matches,
      state.teams as [string, string],
      state.seriesBestOf,
    );
  }

  // "none" format has no playoff matches — the champion is the table topper,
  // decided the moment the round-robin completes.
  if (state.playoffFormat === "none") {
    return isRoundRobinComplete(state)
      ? getTournamentStandings(state.teamStats)[0]?.teamName ?? null
      : null;
  }

  // Otherwise the champion is the winner of the completed final. Prefer the
  // canonical `isFinal` flag; fall back to the legacy `playoffType === "final"`
  // so tournaments created before `isFinal` existed still resolve.
  const finalMatch = state.matches.find(
    (m) =>
      m.isPlayoff &&
      (m.isFinal || m.playoffType === "final") &&
      m.status === "completed",
  );
  return finalMatch?.result?.winner || null;
}

export function isTournamentComplete(state: TournamentState): boolean {
  return getTournamentWinner(state) !== null;
}

export function getStandings(state: TournamentState) {
  return getTournamentStandings(state.teamStats);
}
