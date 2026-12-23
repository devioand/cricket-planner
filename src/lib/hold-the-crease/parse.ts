// Validates a session that crossed a trust boundary (sent to the server, or read
// back from storage). Rebuilds the object field by field, so unknown keys never
// get through. Returns null for anything malformed.

import type { CreaseInnings, CreaseSession, HowOut } from "./types";

const HOW_OUT: HowOut[] = ["bowled", "caught", "run-out", "lbw", "hit-wicket", "other"];
const MAX_BALLS = 5000;
const MAX_PAUSES = 1000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const isTime = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 8.64e15;

function parseInnings(v: unknown, players: string[], rounds: number): CreaseInnings | null {
  if (!isObj(v)) return null;
  if (typeof v.player !== "string" || !players.includes(v.player)) return null;
  if (!isInt(v.round, 1, rounds) || !isTime(v.startedAt)) return null;
  if (v.endedAt !== null && !(isTime(v.endedAt) && v.endedAt >= v.startedAt)) return null;
  if (!Array.isArray(v.shots) || v.shots.length > MAX_BALLS) return null;
  if (!v.shots.every((r) => isInt(r, 0, 10))) return null;
  if (!Array.isArray(v.pauses) || v.pauses.length > MAX_PAUSES) return null;
  const pauses: CreaseInnings["pauses"] = [];
  for (const p of v.pauses) {
    if (!isObj(p) || !isTime(p.from) || !(p.to === null || isTime(p.to))) return null;
    pauses.push({ from: p.from, to: p.to });
  }
  return {
    player: v.player,
    round: v.round,
    startedAt: v.startedAt,
    pauses,
    endedAt: v.endedAt as number | null,
    shots: v.shots as number[],
    howOut: HOW_OUT.includes(v.howOut as HowOut) ? (v.howOut as HowOut) : null,
    carriedBat: v.carriedBat === true,
  };
}

export function parseSession(v: unknown): CreaseSession | null {
  if (!isObj(v)) return null;
  if (!isStr(v.id, 64) || !/^[A-Za-z0-9-]+$/.test(v.id)) return null;
  if (!isStr(v.name, 80)) return null;
  if (!Array.isArray(v.players) || v.players.length < 2 || v.players.length > 5) return null;
  if (!v.players.every((p) => isStr(p, 40))) return null;
  const players = v.players as string[];
  if (new Set(players).size !== players.length) return null;
  if (
    !Array.isArray(v.order) ||
    v.order.length !== players.length ||
    !players.every((p) => (v.order as unknown[]).includes(p))
  )
    return null;
  if (!isInt(v.rounds, 1, 3)) return null;
  if (v.capSeconds !== null && !isInt(v.capSeconds, 1, 86400)) return null;
  if (!isInt(v.runBonusSeconds, 0, 60)) return null;
  if (typeof v.createdAt !== "string" || Number.isNaN(Date.parse(v.createdAt))) return null;
  if (!Array.isArray(v.innings) || v.innings.length > players.length * v.rounds) return null;
  const innings: CreaseInnings[] = [];
  for (const raw of v.innings) {
    const inn = parseInnings(raw, players, v.rounds);
    if (!inn) return null;
    innings.push(inn);
  }
  return {
    id: v.id,
    name: v.name,
    players,
    rounds: v.rounds,
    order: v.order as string[],
    capSeconds: v.capSeconds as number | null,
    runBonusSeconds: v.runBonusSeconds,
    leaderBatsLast: v.leaderBatsLast === true,
    innings,
    createdAt: v.createdAt,
  };
}
