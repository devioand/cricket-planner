// Who a typed name means. Games keep the names exactly as they were typed; when
// a player claims their profile, those spellings show their own name instead.
// Pure, so every kind of game is renamed the same way and tested without a
// database.

import type { TournamentState } from "@/contexts/tournament-context/types";
import type { BeltSession } from "@/lib/hold-the-belt/types";
import { playerKey } from "@/lib/hold-the-crease/records";
import type { CreaseSession } from "@/lib/hold-the-crease/types";
import { membersOf, TEAM_JOIN } from "@/lib/teams";

export const MAX_NAME = 24;

/** Typed name (as a `playerKey`) to the name to show. */
export type Names = ReadonlyMap<string, string>;

type Rename = (name: string) => string;

/** A name someone typed for themselves, or null. "+" joins players in a team. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.replace(/\+/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NAME).trim();
  return name || null;
}

export const shownName = (names: Names, name: string) => names.get(playerKey(name)) ?? name;

/** Renames one game's players, unless that would make two of them the same. */
function renamer(names: Names, players: string[]): Rename {
  const count = (list: string[]) => new Set(list.map(playerKey)).size;
  const rename: Rename = (n) => shownName(names, n);
  return count(players.map(rename)) === count(players) ? rename : (n) => n;
}

/** A team named after its players follows them; a name of its own stays. */
function renameTeam(team: string, members: string[], rename: Rename): string {
  return team === members.join(TEAM_JOIN) ? members.map(rename).join(TEAM_JOIN) : team;
}

/** A team known only by its name, as saved in older results. */
export const shownTeam = (names: Names, team: string) => {
  const members = membersOf(team);
  return renameTeam(team, members, renamer(names, members));
};

export function renameSides<T extends { name: string; members: string[] }>(
  sides: T[],
  names: Names,
): { sides: T[]; team: Rename } {
  const rename = renamer(names, sides.flatMap((s) => s.members));
  const teams = new Map(sides.map((s) => [s.name, renameTeam(s.name, s.members, rename)]));
  return {
    sides: sides.map((s) => ({ ...s, name: teams.get(s.name) as string, members: s.members.map(rename) })),
    team: (name) => teams.get(name) ?? name,
  };
}

export function renameState(state: TournamentState, names: Names): TournamentState {
  if (names.size === 0) return state;
  const { sides, team } = renameSides(
    state.teams.map((name) => ({ name, members: membersOf(name, state.members) })),
    names,
  );
  return {
    ...state,
    teams: sides.map((s) => s.name),
    members: Object.fromEntries(sides.map((s) => [s.name, s.members])),
    teamStats: Object.fromEntries(
      Object.values(state.teamStats).map((s) => [
        team(s.teamName),
        {
          ...s,
          teamName: team(s.teamName),
          ...(s.biggestWin && { biggestWin: { ...s.biggestWin, opponent: team(s.biggestWin.opponent) } }),
        },
      ]),
    ),
    matches: state.matches.map((m) => ({
      ...m,
      team1: team(m.team1),
      team2: team(m.team2),
      ...(m.toss && {
        toss: { ...m.toss, tossWinner: team(m.toss.tossWinner), tossLoser: team(m.toss.tossLoser) },
      }),
      ...(m.result && {
        result: {
          ...m.result,
          winner: team(m.result.winner),
          loser: team(m.result.loser),
          team1Innings: m.result.team1Innings && {
            ...m.result.team1Innings,
            teamName: team(m.result.team1Innings.teamName),
          },
          team2Innings: m.result.team2Innings && {
            ...m.result.team2Innings,
            teamName: team(m.result.team2Innings.teamName),
          },
        },
      }),
    })),
  };
}

export function renameCrease(s: CreaseSession, names: Names): CreaseSession {
  if (names.size === 0) return s;
  const rename = renamer(names, s.players);
  return {
    ...s,
    players: s.players.map(rename),
    order: s.order.map(rename),
    innings: s.innings.map((i) => ({ ...i, player: rename(i.player) })),
  };
}

export function renameBelt(s: BeltSession, names: Names): BeltSession {
  if (names.size === 0) return s;
  const rename = renamer(names, s.players);
  return {
    ...s,
    players: s.players.map(rename),
    results: s.results.map((r) => ({ ...r, winner: rename(r.winner), loser: rename(r.loser) })),
  };
}
