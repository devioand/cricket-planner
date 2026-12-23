// The shelf: every game in the app, in the order it is shown.

import type { TournamentType } from "@/contexts/tournament-context/types";

export type GameId = "cup" | "score" | "crease" | "belt";
/** The two games made of cricket matches between sides. */
export type MatchGame = "cup" | "score";

export interface GameInfo {
  id: GameId;
  name: string;
  path: string;
  rule: string;
  players: string;
}

export const GAMES: Record<GameId, GameInfo> = {
  cup: {
    id: "cup",
    name: "Hold the Cup",
    path: "/cup",
    rule: "Everyone plays everyone, then playoffs",
    players: "3 or more, solo or in teams",
  },
  score: {
    id: "score",
    name: "Settle the Score",
    path: "/score",
    rule: "Two sides, best of 3, 5 or 7",
    players: "2 to 8 players",
  },
  crease: {
    id: "crease",
    name: "Hold the Crease",
    path: "/crease",
    rule: "Bat the longest to win",
    players: "2 to 5 players",
  },
  belt: {
    id: "belt",
    name: "Hold the Belt",
    path: "/belt",
    rule: "Winner stays on",
    players: "3 to 8 players",
  },
};

export const GAME_ORDER: GameId[] = ["cup", "score", "crease", "belt"];

export const matchGameOf = (algorithm: TournamentType): MatchGame =>
  algorithm === "series" ? "score" : "cup";

export const matchGameHref = (algorithm: TournamentType, id: string) =>
  `${GAMES[matchGameOf(algorithm)].path}/${id}`;
