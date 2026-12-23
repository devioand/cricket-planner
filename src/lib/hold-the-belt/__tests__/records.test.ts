import { BeltStore } from "../belt-store";
import { parseSession } from "../parse";
import {
  brokenRecords, championOf, deriveRecords, deriveReigns,
} from "../records";
import { applyResult } from "../engine";
import type { BeltSession } from "../types";

const T0 = Date.parse("2026-12-01T10:00:00Z");
/** Plays `winners` in order, one minute apart, on day `day`. */
const play = (
  id: string, day: number, winners: string[],
  players = ["Ali", "Sara", "Omar"], over: Partial<BeltSession> = {},
) =>
  winners.reduce<BeltSession>(
    (s, w, i) => applyResult(s, w, undefined, T0 + day * 86_400_000 + i * 60_000),
    {
      id, name: "Belt", players, targetStreak: 3, gameCap: 12, results: [],
      createdAt: new Date(T0 + day * 86_400_000).toISOString(), ...over,
    },
  );

// Ali beats Sara; Omar takes it, holds against Sara, then Ali.
const A = play("a", 0, ["Ali", "Omar", "Omar", "Omar"]);
const B = play("b", 1, ["Ali", "Ali", "Ali"]);

it("tells a game as reigns", () => {
  expect(deriveReigns(A)).toEqual([
    { player: "Ali", beat: ["Sara"], tookFrom: null },
    { player: "Omar", beat: ["Ali", "Sara", "Ali"], tookFrom: "Ali" },
  ]);
});

it("derives the holder, records and careers", () => {
  const r = deriveRecords([B, A]);
  expect(r.reigning).toMatchObject({ player: "Ali", gameId: "b", titlesInARow: 1 });
  expect(r.longestReign).toEqual({ player: "Omar", value: 3, gameId: "a" }); // first to 3 keeps it
  expect(r.titlesInARow).toBeNull();
  expect(r.mostTakeovers).toEqual({ player: "Omar", value: 1 });
  expect(r.careers[0]).toMatchObject({
    player: "Ali", games: 2, titles: 1, wins: 4, losses: 2, bestReign: 3,
  });
});

it("counts titles in a row across spellings", () => {
  const C = play("c", 2, ["ali", "ali", "ali"], ["ali", "Sara", "Omar"]);
  const r = deriveRecords([A, B, C]);
  expect(r.reigning).toMatchObject({ player: "ali", titlesInARow: 2 });
  expect(r.titlesInARow).toEqual({ player: "ali", value: 2, gameId: "c" });
  expect(brokenRecords(C, [A, B, C])).toEqual(["titles-in-a-row"]);
  expect(brokenRecords(A, [A, B, C])).toEqual([]);
});

it("treats a champion who can't be caught as decided", () => {
  // Three in a row, then out. One game is left, and nobody can reach three.
  const s = play("d", 0, ["Ali", "Ali", "Ali", "Sara"], undefined, { targetStreak: 4, gameCap: 5 });
  const live = play("e", 0, ["Ali"]);
  expect(championOf(s)).toBe("Ali");
  expect(championOf(live)).toBeNull();
  expect(deriveRecords([live]).careers).toEqual([]);
});

it("accepts real games and rejects impossible ones", () => {
  expect(parseSession(JSON.parse(JSON.stringify(A)))).toEqual(A);
  expect(parseSession({ ...A, extra: 1 })).not.toHaveProperty("extra");
  expect(parseSession({ ...A, players: ["Ali", "Sara"] })).toBeNull();
  // Omar isn't on the pitch in game one.
  expect(parseSession({ ...A, results: [{ winner: "Omar", loser: "Ali" }] })).toBeNull();
  // Results after the belt is won.
  expect(parseSession({ ...B, results: [...B.results, ...B.results] })).toBeNull();
  expect(parseSession(null)).toBeNull();
});

describe("store", () => {
  beforeEach(() => window.localStorage.clear());

  it("forgets the saved copy when a result changes, and keeps history on a rematch", () => {
    const s = BeltStore.create({ name: "x", players: ["Ali", "Sara", "Omar"], targetStreak: 2, gameCap: 8 });
    const store = new BeltStore(s);
    store.recordWinner("Sara", T0);
    store.recordWinner("Sara", T0 + 1);
    BeltStore.markSynced(s.id);
    const next = store.rematch();
    expect(next.id).not.toBe(s.id);
    expect(next.players).toEqual(["Sara", "Ali", "Omar"]);
    expect(next.results).toEqual([]);
    expect(BeltStore.isSynced(s.id)).toBe(true);
    store.undo();
    expect(BeltStore.isSynced(s.id)).toBe(false);
    expect(BeltStore.listLocal()).toHaveLength(2);
  });
});
