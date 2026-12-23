// Turns the setup choices into a game with its fixtures. Pure: the setup screen
// uses the same call to preview the matches and to create them.

import * as engine from "@/contexts/tournament-context/engine";
import type {
  PlayoffConfig,
  PlayoffFormat,
  SeriesBestOf,
  TournamentState,
  TrophyConfig,
} from "@/contexts/tournament-context/types";
import type { MatchGame } from "@/lib/games";
import { TEAM_JOIN } from "@/lib/teams";

export interface GameSetup {
  kind: MatchGame;
  /** The players in each side. */
  sides: string[][];
  overs: number;
  wickets: number;
  trophy: TrophyConfig;
  startsAt?: string; // ISO
  // Hold the Cup
  twice?: boolean;
  playoffFormat?: PlayoffFormat;
  playoffConfig?: PlayoffConfig | null;
  // Settle the Score
  bestOf?: SeriesBestOf;
}

/** Null when the choices don't make a game yet. */
export function buildGame(setup: GameSetup): TournamentState | null {
  const members = Object.fromEntries(setup.sides.map((p) => [p.join(TEAM_JOIN), p]));
  let s: TournamentState = { ...engine.initialState, members, trophy: setup.trophy };
  for (const team of Object.keys(members)) s = engine.addTeam(s, team);
  s = engine.setMaxOvers(s, setup.overs);
  s = engine.setMaxWickets(s, setup.wickets);
  if (setup.kind === "score") {
    s = engine.setAlgorithm(s, "series");
    s = engine.setPlayoffFormat(s, "none");
    s = engine.setSeriesBestOf(s, setup.bestOf ?? 3);
  } else {
    if (s.teams.length < 3) return null;
    s = engine.setPlayoffFormat(s, setup.playoffFormat ?? "none");
    s = engine.setPlayoffConfig(s, setup.playoffConfig ?? null);
  }
  s = engine.setSchedule(s, setup.startsAt, undefined);
  const res = engine.generateMatches(s, { legs: setup.twice ? 2 : 1 });
  return res.success ? res.state : null;
}
