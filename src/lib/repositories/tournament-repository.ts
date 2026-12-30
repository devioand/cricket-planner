import { cache } from "react";
import { pool } from "@/lib/db";
import type { PlayedGame, PlayedMatch } from "@/lib/cup/records";
import { matchGameOf } from "@/lib/games";
import { renameSides, renameState, shownTeam } from "@/lib/names";
import { membersOf } from "@/lib/teams";
import { getNames } from "./names";
import type { FormData } from "@/lib/predictions";
import type {
  TournamentState,
  Match,
  CricketTeamStats,
  CricketMatchResult,
  InningsScore,
  PlayoffConfig,
  TossResult,
  TournamentType,
  TournamentPhase,
  PlayoffFormat,
  SeriesBestOf,
  TossDecision,
  TrophyConfig,
} from "@/contexts/tournament-context/types";
import { getTournamentWinner } from "@/contexts/tournament-context/engine";
import { buildPlayoffConfig } from "@/contexts/tournament-context/algorithms/playoff-engine";

/**
 * Tournament repository — the ONLY place that knows how the in-memory
 * `TournamentState` maps to normalized Postgres rows.
 *
 * The rest of the app (algorithms, reducer, UI) keeps working purely with
 * `TournamentState`. Loading rebuilds that object from rows; saving spreads it
 * back across tables (full replace of children: simple, and always consistent for
 * the small row counts a tournament has).
 *
 * Loading and saving are ONE statement each. The database can be far from the
 * server, so every extra query is a wait someone feels at the ground.
 */

// ── Public shapes ────────────────────────────────────────────────────────────

export type TournamentStatus = "setup" | "in_progress" | "completed";

export interface TeamSummary {
  name: string;
  members: string[];
}

export interface TournamentSummary {
  id: string;
  name: string;
  algorithm: TournamentType;
  status: TournamentStatus;
  playoffFormat: PlayoffFormat;
  winner: string | null;
  trophy: TrophyConfig | null;
  /** Every side with its players, in order. */
  teams: TeamSummary[];
  seriesBestOf: SeriesBestOf;
  maxOvers: number;
  maxWickets: number;
  /** Planned start (ISO) for a scheduled-but-not-started game, else null. */
  scheduledStart: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TournamentRecord {
  id: string;
  name: string;
  status: TournamentStatus;
  state: TournamentState;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const num = (v: unknown): number =>
  v === null || v === undefined ? 0 : Number(v);
const numOrUndef = (v: unknown): number | undefined =>
  v === null || v === undefined ? undefined : Number(v);
const strOrUndef = (v: unknown): string | undefined =>
  v === null || v === undefined ? undefined : String(v);
const isoOrUndef = (v: unknown): string | undefined =>
  v === null || v === undefined ? undefined : new Date(v as string).toISOString();

/** High-level lifecycle derived from the tournament state. */
function deriveStatus(state: TournamentState): TournamentStatus {
  if (!state.isGenerated) return "setup";
  // Uses the engine's winner logic so every format resolves consistently —
  // including "none" (champion = table topper) and custom brackets.
  return getTournamentWinner(state) ? "completed" : "in_progress";
}

// ── Row → state reconstruction ───────────────────────────────────────────────

type Row = Record<string, unknown>;

function rowToTeamStats(r: Row): CricketTeamStats {
  const stats: CricketTeamStats = {
    teamName: String(r.team_name),
    matchesPlayed: num(r.matches_played),
    wins: num(r.wins),
    losses: num(r.losses),
    draws: num(r.draws),
    noResults: num(r.no_results),
    points: num(r.points),
    totalRunsScored: num(r.total_runs_scored),
    totalBallsFaced: num(r.total_balls_faced),
    totalOversPlayed: num(r.total_overs_played),
    totalRunsConceded: num(r.total_runs_conceded),
    totalBallsBowled: num(r.total_balls_bowled),
    totalOversBowled: num(r.total_overs_bowled),
    battingRunRate: num(r.batting_run_rate),
    bowlingRunRate: num(r.bowling_run_rate),
    netRunRate: num(r.net_run_rate),
    highestScore: numOrUndef(r.highest_score),
    lowestScore: numOrUndef(r.lowest_score),
  };
  if (r.biggest_win_opponent) {
    stats.biggestWin = {
      opponent: String(r.biggest_win_opponent),
      margin: num(r.biggest_win_margin),
      marginType: r.biggest_win_margin_type as "runs" | "wickets",
    };
  }
  return stats;
}

function rowToInnings(r: Row): InningsScore {
  return {
    teamName: String(r.team_name),
    runs: num(r.runs),
    wickets: num(r.wickets),
    overs: num(r.overs),
    ballsFaced: num(r.balls_faced),
    isAllOut: Boolean(r.is_all_out),
    runRate: num(r.run_rate),
  };
}

function rowToMatch(r: Row, innings: Row[]): Match {
  const team1Innings = innings.find((i) => i.team_slot === "team1") ?? null;
  const team2Innings = innings.find((i) => i.team_slot === "team2") ?? null;

  const toss: TossResult | undefined = r.toss_winner
    ? {
        tossWinner: String(r.toss_winner),
        decision: r.toss_decision as TossDecision,
        tossLoser: String(r.toss_loser),
      }
    : undefined;

  const hasResult =
    !!team1Innings || !!team2Innings || r.result_match_type != null;

  const result: CricketMatchResult | undefined = hasResult
    ? {
        winner: (r.result_winner as string) ?? "",
        loser: (r.result_loser as string) ?? "",
        isDraw:
          r.result_is_draw == null ? undefined : Boolean(r.result_is_draw),
        isNoResult:
          r.result_is_no_result == null
            ? undefined
            : Boolean(r.result_is_no_result),
        team1Innings: team1Innings ? rowToInnings(team1Innings) : null,
        team2Innings: team2Innings ? rowToInnings(team2Innings) : null,
        marginType: r.result_margin_type as "runs" | "wickets" | undefined,
        margin: numOrUndef(r.result_margin),
        matchType:
          (r.result_match_type as "completed" | "abandoned" | "no-result") ??
          "completed",
      }
    : undefined;

  const match: Match = {
    id: String(r.match_key),
    team1: String(r.team1),
    team2: String(r.team2),
    round: num(r.round),
    status: r.status as Match["status"],
    venue: strOrUndef(r.venue),
    overs: num(r.overs),
    maxWickets: num(r.max_wickets),
    isPlayoff: Boolean(r.is_playoff),
    playoffType: strOrUndef(r.playoff_type),
    label: strOrUndef(r.playoff_label),
    isFinal: Boolean(r.is_final),
    phase: (r.phase as TournamentPhase) ?? undefined,
    secondInningsStarted: Boolean(r.second_innings_started),
    toss,
    result,
  };
  return match;
}

// ── Reads ────────────────────────────────────────────────────────────────────

/** Summaries, each with how its stored team names are shown now. */
const loadTournaments = cache(async (userId: string) => {
  const [{ rows }, names] = await Promise.all([
    pool.query(
      `select t.id, t.name, t.algorithm, t.status, t.playoff_format,
              t.winner, t.trophy, t.max_overs, t.max_wickets,
              t.scheduled_start, t.created_at, t.updated_at,
              t.series_best_of,
              (select coalesce(json_agg(json_build_object('name', te.name, 'members', te.members)
                                        order by te.position), '[]')
                 from public.teams te where te.tournament_id = t.id) as teams
         from public.tournaments t
        where t.user_id = $1
        order by t.updated_at desc`,
      [userId],
    ),
    getNames(userId),
  ]);

  return rows.map((r) => {
    const { sides, team } = renameSides(
      (r.teams as { name: string; members: string[] | null }[]).map(({ name, members }) => ({
        name,
        members: membersOf(name, members ? { [name]: members } : undefined),
      })),
      names,
    );
    const summary: TournamentSummary = {
      id: String(r.id),
      name: String(r.name),
      algorithm: r.algorithm as TournamentType,
      status: r.status as TournamentStatus,
      playoffFormat: r.playoff_format as PlayoffFormat,
      winner: r.winner ? team(String(r.winner)) : null,
      trophy: (r.trophy as TrophyConfig) ?? null,
      teams: sides,
      seriesBestOf: (numOrUndef(r.series_best_of) as SeriesBestOf) ?? 3,
      maxOvers: num(r.max_overs),
      maxWickets: num(r.max_wickets),
      scheduledStart: isoOrUndef(r.scheduled_start) ?? null,
      createdAt: new Date(r.created_at as string).toISOString(),
      updatedAt: new Date(r.updated_at as string).toISOString(),
    };
    return { summary, team };
  });
});

/** Every cup and series, latest first. Loaded once per page. */
export async function listTournaments(userId: string): Promise<TournamentSummary[]> {
  return (await loadTournaments(userId)).map((t) => t.summary);
}

/** Every finished cup and series with its results, for records. Latest first. */
export async function listPlayedGames(userId: string): Promise<PlayedGame[]> {
  const [games, { rows }] = await Promise.all([
    loadTournaments(userId),
    pool.query(
      `select m.tournament_id, m.team1, m.team2, m.result_winner,
              m.result_is_no_result, m.result_margin_type, m.result_margin,
              max(i.runs) filter (where i.team_slot = 'team1') as runs1,
              max(i.runs) filter (where i.team_slot = 'team2') as runs2
         from public.matches m
         join public.tournaments t on t.id = m.tournament_id
         left join public.innings i on i.match_id = m.id
        where t.user_id = $1 and t.status = 'completed' and m.status = 'completed'
        group by m.id
        order by m.match_order`,
      [userId],
    ),
  ]);
  const byGame = new Map<string, PlayedMatch[]>();
  const teamIn = new Map(games.map((g) => [g.summary.id, g.team]));
  for (const r of rows) {
    const team = teamIn.get(String(r.tournament_id));
    if (!team) continue; // finished between the two queries
    const played = !r.result_is_no_result;
    const list = byGame.get(String(r.tournament_id)) ?? [];
    list.push({
      team1: team(String(r.team1)),
      team2: team(String(r.team2)),
      winner: r.result_winner ? team(String(r.result_winner)) : null,
      played,
      runs1: played ? (numOrUndef(r.runs1) ?? null) : null,
      runs2: played ? (numOrUndef(r.runs2) ?? null) : null,
      marginRuns:
        played && r.result_margin_type === "runs" ? num(r.result_margin) : null,
    });
    byGame.set(String(r.tournament_id), list);
  }
  return games
    .map((g) => g.summary)
    .filter((g) => g.status === "completed" && g.winner)
    .map((g) => ({
      id: g.id,
      kind: matchGameOf(g.algorithm),
      name: g.name,
      winner: g.winner as string,
      teams: g.teams,
      at: Date.parse(g.updatedAt),
      matches: byGame.get(g.id) ?? [],
    }));
}

/**
 * Real pre-match form for the sides of a game: each one's overall record (from
 * the user's COMPLETED tournaments) plus head-to-head. Feeds the prediction
 * model. Matching is by name, case-insensitive. A side that is missing simply
 * means "no history" — the model then declines to predict.
 */
export async function getGameForm(userId: string, gameId: string): Promise<FormData> {
  const [names, sidesRes, formRes, h2hRes] = await Promise.all([
    getNames(userId),
    pool.query(
      `select te.name from public.teams te
         join public.tournaments t on t.id = te.tournament_id
        where te.tournament_id = $2 and t.user_id = $1`,
      [userId, gameId],
    ),
    pool.query(
      `select lower(ts.team_name) as name,
              sum(ts.matches_played)::int as played,
              sum(ts.wins)::int as wins,
              coalesce(sum(ts.net_run_rate), 0)::float as nrr,
              count(*)::int as games
         from public.team_stats ts
         join public.tournaments t on t.id = ts.tournament_id
        where t.user_id = $1 and t.status = 'completed'
        group by lower(ts.team_name)`,
      [userId],
    ),
    pool.query(
      `select lower(m.result_winner) as winner, lower(m.result_loser) as loser, count(*)::int as times
         from public.matches m
         join public.tournaments t on t.id = m.tournament_id
        where t.user_id = $1 and t.status = 'completed'
          and m.result_winner <> '' and m.result_loser <> ''
        group by 1, 2`,
      [userId],
    ),
  ]);
  // One player can be behind several typed names, so add those up.
  const key = (team: unknown) => shownTeam(names, String(team)).toLowerCase();
  const sides = new Set(sidesRes.rows.map((r) => key(r.name)));

  const totals = new Map<string, { played: number; wins: number; nrr: number; games: number }>();
  for (const r of formRes.rows) {
    const side = key(r.name);
    if (!sides.has(side)) continue;
    const t = totals.get(side) ?? { played: 0, wins: 0, nrr: 0, games: 0 };
    t.played += Number(r.played);
    t.wins += Number(r.wins);
    t.nrr += Number(r.nrr) || 0;
    t.games += Number(r.games);
    totals.set(side, t);
  }
  const form: FormData["form"] = {};
  for (const [side, { played, wins, nrr, games }] of totals) form[side] = { played, wins, nrr: nrr / games };

  const h2h: FormData["h2h"] = {};
  for (const r of h2hRes.rows) {
    const w = key(r.winner);
    const l = key(r.loser);
    if (sides.has(w) && sides.has(l)) (h2h[w] ??= {})[l] = (h2h[w][l] ?? 0) + Number(r.times);
  }

  return { form, h2h };
}

/** Rebuild a TournamentRecord from a tournament row and its child rows. */
function toRecord(t: Row): TournamentRecord {
  const id = String(t.id);
  const teamRows = t.team_rows as Row[];
  const matchRows = t.match_rows as (Row & { innings: Row[] })[];

  const teamStats: Record<string, CricketTeamStats> = {};
  for (const r of t.stat_rows as Row[]) {
    teamStats[String(r.team_name)] = rowToTeamStats(r);
  }

  const matches: Match[] = matchRows.map((m) => rowToMatch(m, m.innings));

  const playoffFormat = t.playoff_format as PlayoffFormat;
  const teams = teamRows.map((r) => String(r.name));
  const members = Object.fromEntries(
    teamRows.map((r) => {
      const name = String(r.name);
      const saved = r.members as string[] | null;
      return [name, membersOf(name, saved ? { [name]: saved } : undefined)];
    }),
  );
  const isGenerated = Boolean(t.is_generated);

  // `playoff_config` is null for rows created before flexible playoffs. For
  // already-generated legacy tournaments, rebuild the config from the format so
  // bracket advancement + winner logic keep working.
  const playoffConfig: PlayoffConfig | null = t.playoff_config
    ? (t.playoff_config as PlayoffConfig)
    : isGenerated
      ? buildPlayoffConfig(playoffFormat, teams.length, null)
      : null;

  const state: TournamentState = {
    algorithm: t.algorithm as TournamentType,
    teams,
    members,
    maxOvers: num(t.max_overs),
    maxWickets: num(t.max_wickets),
    matches,
    isGenerated,
    teamStats,
    phase: t.phase as TournamentPhase,
    playoffFormat,
    playoffConfig,
    seriesBestOf: (numOrUndef(t.series_best_of) as SeriesBestOf) ?? 3,
    trophy: (t.trophy as TrophyConfig) ?? null,
    scheduledStart: isoOrUndef(t.scheduled_start),
    scheduledEnd: isoOrUndef(t.scheduled_end),
  };

  return {
    id,
    name: String(t.name),
    status: t.status as TournamentStatus,
    state,
  };
}

/** Load a tournament the user owns, whole. */
export async function getTournament(
  userId: string,
  id: string,
): Promise<TournamentRecord | null> {
  const [{ rows }, names] = await Promise.all([
    pool.query(
      `select t.*,
              (select coalesce(json_agg(te order by te.position), '[]')
                 from public.teams te where te.tournament_id = t.id) as team_rows,
              (select coalesce(json_agg(ts), '[]')
                 from public.team_stats ts where ts.tournament_id = t.id) as stat_rows,
              (select coalesce(json_agg(
                        to_jsonb(m) || jsonb_build_object('innings',
                          (select coalesce(jsonb_agg(i), '[]')
                             from public.innings i where i.match_id = m.id))
                        order by m.match_order), '[]')
                 from public.matches m where m.tournament_id = t.id) as match_rows
         from public.tournaments t
        where t.id = $1 and t.user_id = $2`,
      [id, userId],
    ),
    getNames(userId),
  ]);
  if (!rows[0]) return null;
  const record = toRecord(rows[0]);
  return { ...record, state: renameState(record.state, names) };
}

// ── Writes ───────────────────────────────────────────────────────────────────

const TEAM_COLS = ["name", "position", "members"];
const STAT_COLS = [
  "team_name", "matches_played", "wins", "losses", "draws", "no_results", "points",
  "total_runs_scored", "total_balls_faced", "total_overs_played", "total_runs_conceded",
  "total_balls_bowled", "total_overs_bowled", "batting_run_rate", "bowling_run_rate",
  "net_run_rate", "highest_score", "lowest_score", "biggest_win_opponent",
  "biggest_win_margin", "biggest_win_margin_type",
];
const MATCH_COLS = [
  "match_key", "match_order", "team1", "team2", "round", "status", "venue", "overs",
  "max_wickets", "is_playoff", "playoff_type", "is_final", "playoff_label", "phase",
  "second_innings_started", "toss_winner", "toss_decision", "toss_loser", "result_winner",
  "result_loser", "result_is_draw", "result_is_no_result", "result_margin_type",
  "result_margin", "result_match_type",
];
const INNINGS_COLS = [
  "team_slot", "team_name", "runs", "wickets", "overs", "balls_faced", "is_all_out", "run_rate",
];

/**
 * The part of a save that replaces a game's teams, table, matches and innings.
 * It follows a `game` CTE holding the id of the game being saved (no row means
 * nothing is written) and takes `childParams` as its four parameters, numbered
 * from `first`.
 *
 * Every part of one statement runs in no fixed order, so each insert waits for
 * its delete by counting what was deleted. Innings go with their matches.
 */
function replaceChildren(first: number): string {
  const replace = (table: string, cols: string[], param: number) => `
    old_${table} as (
      delete from public.${table} where tournament_id in (select id from game) returning 1
    ),
    new_${table} as (
      insert into public.${table} (tournament_id, ${cols.join(", ")})
      select game.id, ${cols.map((c) => `r.${c}`).join(", ")}
        from game, jsonb_populate_recordset(null::public.${table}, $${param}::jsonb) r
       where (select count(*) from old_${table}) >= 0
      returning *
    )`;
  return `${replace("teams", TEAM_COLS, first)},
    ${replace("team_stats", STAT_COLS, first + 1)},
    ${replace("matches", MATCH_COLS, first + 2)},
    new_innings as (
      insert into public.innings (match_id, ${INNINGS_COLS.join(", ")})
      select m.id, ${INNINGS_COLS.map((c) => `r.${c}`).join(", ")}
        from jsonb_array_elements($${first + 3}::jsonb) e
        join new_matches m on m.match_key = e ->> 'match_key'
        cross join lateral jsonb_populate_record(null::public.innings, e) r
    )`;
}

function childParams(state: TournamentState): string[] {
  const teams = state.teams.map((name, position) => ({
    name,
    position,
    members: membersOf(name, state.members),
  }));
  const stats = Object.values(state.teamStats).map((s) => ({
    team_name: s.teamName,
    matches_played: s.matchesPlayed,
    wins: s.wins,
    losses: s.losses,
    draws: s.draws,
    no_results: s.noResults,
    points: s.points,
    total_runs_scored: s.totalRunsScored,
    total_balls_faced: s.totalBallsFaced,
    total_overs_played: s.totalOversPlayed,
    total_runs_conceded: s.totalRunsConceded,
    total_balls_bowled: s.totalBallsBowled,
    total_overs_bowled: s.totalOversBowled,
    batting_run_rate: s.battingRunRate,
    bowling_run_rate: s.bowlingRunRate,
    net_run_rate: s.netRunRate,
    highest_score: s.highestScore,
    lowest_score: s.lowestScore,
    biggest_win_opponent: s.biggestWin?.opponent,
    biggest_win_margin: s.biggestWin?.margin,
    biggest_win_margin_type: s.biggestWin?.marginType,
  }));
  const matches = state.matches.map((m, i) => ({
    match_key: m.id,
    match_order: i,
    team1: m.team1,
    team2: m.team2,
    round: m.round,
    status: m.status,
    venue: m.venue,
    overs: m.overs,
    max_wickets: m.maxWickets,
    is_playoff: m.isPlayoff ?? false,
    playoff_type: m.playoffType,
    is_final: m.isFinal ?? false,
    playoff_label: m.label,
    phase: m.phase,
    second_innings_started: m.secondInningsStarted ?? false,
    toss_winner: m.toss?.tossWinner,
    toss_decision: m.toss?.decision,
    toss_loser: m.toss?.tossLoser,
    result_winner: m.result?.winner,
    result_loser: m.result?.loser,
    result_is_draw: m.result?.isDraw,
    result_is_no_result: m.result?.isNoResult,
    result_margin_type: m.result?.marginType,
    result_margin: m.result?.margin,
    result_match_type: m.result?.matchType,
  }));
  const innings = state.matches.flatMap((m) =>
    ([["team1", m.result?.team1Innings], ["team2", m.result?.team2Innings]] as const).flatMap(
      ([slot, inn]) =>
        inn
          ? [{
              match_key: m.id,
              team_slot: slot,
              team_name: inn.teamName,
              runs: inn.runs,
              wickets: inn.wickets,
              overs: inn.overs,
              balls_faced: inn.ballsFaced,
              is_all_out: inn.isAllOut,
              run_rate: inn.runRate,
            }]
          : [],
    ),
  );
  return [teams, stats, matches, innings].map((rows) => JSON.stringify(rows));
}

/**
 * Create a game with its fixtures, filed under the user's active club, and note
 * that these club players turned out. A game's club never changes after this.
 */
export async function createGame(
  userId: string,
  name: string,
  state: TournamentState,
  players: string[],
  preferredClubId: string | null,
): Promise<string> {
  const { rows } = await pool.query(
    `with club as (
       select id from public.clubs where user_id = $1
        order by (id::text is not distinct from $2::text) desc, updated_at desc
        limit 1
     ),
     game as (
       insert into public.tournaments
         (user_id, club_id, name, algorithm, playoff_format, playoff_config, max_overs,
          max_wickets, is_generated, phase, status, trophy, scheduled_start, series_best_of)
       values ($1, (select id from club), $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       returning id
     ),
     played as (
       update public.club_players cp set last_played_at = now()
         from public.people pe
        where cp.club_id in (select id from club) and cp.person_id = pe.id
          and lower(pe.name) = any($15::text[])
     ),
     ${replaceChildren(16)}
     select id from game`,
    [
      userId,
      preferredClubId,
      name,
      state.algorithm,
      state.playoffFormat,
      state.playoffConfig ? JSON.stringify(state.playoffConfig) : null,
      state.maxOvers,
      state.maxWickets,
      state.isGenerated,
      state.phase,
      deriveStatus(state),
      state.trophy ? JSON.stringify(state.trophy) : null,
      state.scheduledStart ?? null,
      state.seriesBestOf,
      players.map((p) => p.trim().toLowerCase()),
      ...childParams(state),
    ],
  );
  return String(rows[0].id);
}

export async function deleteTournament(
  userId: string,
  id: string,
): Promise<void> {
  await pool.query(
    `delete from public.tournaments where id = $1 and user_id = $2`,
    [id, userId],
  );
}

/**
 * Save the whole game as it stands (checks ownership, replaces every child).
 * Returns the new `updated_at`, so the caller knows when it was last saved.
 */
export async function saveTournamentState(
  userId: string,
  id: string,
  state: TournamentState,
  { finished = false } = {},
): Promise<string> {
  // A decided game stays open until its win is saved, so the last score can
  // still be corrected. Once finished, only a finishing save may touch it.
  const status = deriveStatus(state);
  const decided = status === "completed";
  const { rows } = await pool.query(
    `with game as (
       update public.tournaments
          set algorithm = $1, playoff_format = $2, playoff_config = $3,
              max_overs = $4, max_wickets = $5, is_generated = $6, phase = $7,
              status = $8, winner = $9, trophy = $10,
              scheduled_start = $11, scheduled_end = $12, series_best_of = $13
        where id = $14 and user_id = $15 and (status <> 'completed' or $16)
        returning id, updated_at
     ),
     ${replaceChildren(17)}
     select updated_at from game`,
    [
      state.algorithm,
      state.playoffFormat,
      state.playoffConfig ? JSON.stringify(state.playoffConfig) : null,
      state.maxOvers,
      state.maxWickets,
      state.isGenerated,
      state.phase,
      decided && !finished ? "in_progress" : status,
      finished ? getTournamentWinner(state) : null,
      state.trophy ? JSON.stringify(state.trophy) : null,
      state.scheduledStart ?? null,
      state.scheduledEnd ?? null,
      state.seriesBestOf,
      id,
      userId,
      finished && decided,
      ...childParams(state),
    ],
  );
  if (rows.length === 0) {
    throw new Error("Game not found, not yours, or already finished");
  }
  return new Date(rows[0].updated_at as string).toISOString();
}
