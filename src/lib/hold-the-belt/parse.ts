// Validates a session that crossed a trust boundary (sent to the server, or read
// back from storage). Rebuilds it by replaying the winners through the engine,
// so an impossible result log or unknown keys never get through. Returns null
// for anything malformed.

import { applyResult } from "./engine";
import type { BeltSession } from "./types";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const isTime = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 8.64e15;

export function parseSession(v: unknown): BeltSession | null {
  if (!isObj(v)) return null;
  if (!isStr(v.id, 64) || !/^[A-Za-z0-9-]+$/.test(v.id)) return null;
  if (!isStr(v.name, 80)) return null;
  if (!Array.isArray(v.players) || v.players.length < 3 || v.players.length > 8) return null;
  if (!v.players.every((p) => isStr(p, 80))) return null;
  const players = v.players as string[];
  if (new Set(players).size !== players.length) return null;
  if (!isInt(v.targetStreak, 2, 6) || !isInt(v.gameCap, v.targetStreak, 40)) return null;
  if (typeof v.createdAt !== "string" || Number.isNaN(Date.parse(v.createdAt))) return null;
  if (!Array.isArray(v.results) || v.results.length > v.gameCap) return null;

  let session: BeltSession = {
    id: v.id,
    name: v.name,
    players,
    targetStreak: v.targetStreak,
    gameCap: v.gameCap,
    results: [],
    createdAt: v.createdAt,
  };
  for (const r of v.results) {
    if (!isObj(r) || typeof r.winner !== "string") return null;
    const next = applyResult(
      session,
      r.winner,
      isStr(r.note, 200) ? r.note : undefined,
      isTime(r.at) ? r.at : undefined,
    );
    if (next === session) return null; // not on the pitch, or already decided
    session = next;
  }
  return session;
}
