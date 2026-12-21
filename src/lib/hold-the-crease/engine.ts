import type {
  CreaseAwards,
  CreaseInnings,
  CreaseSession,
  CreaseStanding,
  CreaseView,
  HowOut,
} from "./types";

// ── Clock maths ──────────────────────────────────────────────────────────────

/** Total paused ms of an innings, up to `end` (open pauses run until `end`). */
function pausedMs(inn: CreaseInnings, end: number): number {
  let total = 0;
  for (const p of inn.pauses) {
    const to = Math.min(p.to ?? end, end);
    if (to > p.from) total += to - p.from;
  }
  return total;
}

/** Unclamped time at the crease in ms. */
function rawInningsMs(inn: CreaseInnings, now: number): number {
  const end = inn.endedAt ?? now;
  return Math.max(0, end - inn.startedAt - pausedMs(inn, end));
}

/**
 * Time at the crease in ms, clamped to the session's cap and floored to whole
 * seconds — the clock shows whole seconds, so every total, gap and target is
 * counted the same way and the numbers on screen always add up.
 */
export function inningsMs(
  s: CreaseSession,
  inn: CreaseInnings,
  now: number,
): number {
  const raw = rawInningsMs(inn, now);
  const capped = s.capSeconds ? Math.min(raw, s.capSeconds * 1000) : raw;
  return Math.floor(capped / 1000) * 1000;
}

export const runsOf = (inn: CreaseInnings) =>
  inn.shots.reduce((sum, r) => sum + r, 0);

/** Innings score in ms: time at the crease plus the run bonus. */
export function inningsScoreMs(
  s: CreaseSession,
  inn: CreaseInnings,
  now: number,
): number {
  return inningsMs(s, inn, now) + runsOf(inn) * s.runBonusSeconds * 1000;
}

/** True once the live innings has reached the time cap. */
export function capReached(s: CreaseSession, now: number): boolean {
  const last = s.innings[s.innings.length - 1];
  if (!last || last.endedAt !== null || !s.capSeconds) return false;
  return rawInningsMs(last, now) >= s.capSeconds * 1000;
}

// ── Table ────────────────────────────────────────────────────────────────────

function computeStandings(
  s: CreaseSession,
  innings: CreaseInnings[],
  now: number,
): CreaseStanding[] {
  const rows = new Map<string, CreaseStanding>();
  for (const p of s.players) {
    rows.set(p, {
      player: p,
      totalMs: 0,
      timeMs: 0,
      runs: 0,
      balls: 0,
      inningsPlayed: 0,
      bestInningsMs: 0,
      isLeader: false,
    });
  }
  for (const inn of innings) {
    const row = rows.get(inn.player);
    if (!row) continue;
    const t = inningsMs(s, inn, now);
    row.timeMs += t;
    row.totalMs += inningsScoreMs(s, inn, now);
    row.runs += runsOf(inn);
    row.balls += inn.shots.length;
    row.inningsPlayed += 1;
    row.bestInningsMs = Math.max(row.bestInningsMs, t);
  }
  const seed = (p: string) => s.order.indexOf(p);
  const sorted = [...rows.values()].sort(
    (a, b) =>
      b.totalMs - a.totalMs ||
      b.runs - a.runs ||
      b.balls - a.balls ||
      seed(a.player) - seed(b.player),
  );
  if (sorted[0] && sorted[0].totalMs > 0) sorted[0].isLeader = true;
  return sorted;
}

/**
 * Batting order for a round. Round 1 is the drawn order. Later rounds, with
 * `leaderBatsLast`, go lowest total first so the leader bats last and always
 * knows the exact time to beat; ties keep the drawn order.
 */
export function roundOrder(s: CreaseSession, round: number): string[] {
  if (round <= 1 || !s.leaderBatsLast) return s.order;
  const before = s.innings.filter((i) => i.round < round);
  // Evaluate finished innings only; their end times make `now` irrelevant.
  const table = computeStandings(s, before, 0);
  const total = new Map(table.map((r) => [r.player, r.totalMs]));
  return [...s.order].sort(
    (a, b) =>
      (total.get(a) ?? 0) - (total.get(b) ?? 0) ||
      s.order.indexOf(a) - s.order.indexOf(b),
  );
}

// ── Live view ────────────────────────────────────────────────────────────────

export function deriveView(s: CreaseSession, now: number): CreaseView {
  const n = s.players.length;
  const k = s.innings.length;
  const last = s.innings[k - 1] ?? null;
  const batting = !!last && last.endedAt === null;

  let round: number;
  let batterIndex: number;
  let phase: CreaseView["phase"];
  if (batting) {
    phase = "batting";
    round = last.round;
    batterIndex = Math.max(0, roundOrder(s, round).indexOf(last.player));
  } else if (k >= s.rounds * n) {
    phase = "done";
    round = s.rounds;
    batterIndex = n;
  } else {
    phase = "ready";
    round = Math.floor(k / n) + 1;
    batterIndex = k % n;
  }
  const order = roundOrder(s, round);
  const batter = phase === "done" ? null : (order[batterIndex] ?? null);

  const standings = computeStandings(s, s.innings, now);
  const leader = standings[0]?.isLeader ? standings[0] : null;

  const current = batting ? last : null;
  const currentMs = current ? inningsMs(s, current, now) : 0;
  const currentScoreMs = current ? inningsScoreMs(s, current, now) : 0;
  const paused =
    !!current && current.pauses.some((p) => p.to === null);

  // Target: what this innings must score to draw level with the best other.
  let targetMs: number | null = null;
  let chasing: string | null = null;
  if (batter) {
    const mine = standings.find((r) => r.player === batter);
    const before = (mine?.totalMs ?? 0) - currentScoreMs;
    const rival = standings.find((r) => r.player !== batter && r.totalMs > 0);
    if (rival && rival.totalMs > before) {
      targetMs = rival.totalMs - before;
      chasing = rival.player;
    }
  }

  let champion: string | null = null;
  let coChampions: string[] = [];
  if (phase === "done" && standings[0]) {
    const top = standings[0];
    champion = top.player;
    coChampions = standings
      .slice(1)
      .filter(
        (r) =>
          r.totalMs === top.totalMs &&
          r.runs === top.runs &&
          r.balls === top.balls,
      )
      .map((r) => r.player);
  }

  return {
    phase,
    round,
    roundOrder: order,
    batterIndex,
    batter,
    current,
    currentMs,
    currentScoreMs,
    paused,
    standings,
    leader,
    targetMs,
    chasing,
    champion,
    coChampions,
  };
}

export function deriveAwards(s: CreaseSession): CreaseAwards {
  const done = s.innings.filter((i) => i.endedAt !== null);
  const runs = new Map<string, number>();
  const balls = new Map<string, number>();
  let longestStay: CreaseAwards["longestStay"] = null;
  let quickestOut: CreaseAwards["quickestOut"] = null;
  const carried = new Set<string>();
  for (const inn of done) {
    runs.set(inn.player, (runs.get(inn.player) ?? 0) + runsOf(inn));
    balls.set(inn.player, (balls.get(inn.player) ?? 0) + inn.shots.length);
    const ms = inningsMs(s, inn, 0);
    if (!longestStay || ms > longestStay.ms) longestStay = { player: inn.player, ms };
    if (inn.carriedBat) carried.add(inn.player);
    else if (!quickestOut || ms < quickestOut.ms) quickestOut = { player: inn.player, ms };
  }
  const top = (m: Map<string, number>) => {
    let best: [string, number] | null = null;
    for (const e of m) if (e[1] > 0 && (!best || e[1] > best[1])) best = e;
    return best;
  };
  const r = top(runs);
  const b = top(balls);
  return {
    mostRuns: r ? { player: r[0], runs: r[1] } : null,
    mostBalls: b ? { player: b[0], balls: b[1] } : null,
    longestStay,
    quickestOut,
    carriedBat: [...carried],
  };
}

// ── Actions (pure; return the same object when nothing changes) ─────────────

function updateLast(
  s: CreaseSession,
  fn: (inn: CreaseInnings) => CreaseInnings | null,
): CreaseSession {
  const last = s.innings[s.innings.length - 1];
  if (!last) return s;
  const next = fn(last);
  if (!next) return s;
  return { ...s, innings: [...s.innings.slice(0, -1), next] };
}

const isLive = (inn: CreaseInnings) => inn.endedAt === null;

/** Put the next batter in and start their clock. */
export function startInnings(s: CreaseSession, now: number): CreaseSession {
  const v = deriveView(s, now);
  if (v.phase !== "ready" || !v.batter) return s;
  const inn: CreaseInnings = {
    player: v.batter,
    round: v.round,
    startedAt: now,
    pauses: [],
    endedAt: null,
    shots: [],
    howOut: null,
    carriedBat: false,
  };
  return { ...s, innings: [...s.innings, inn] };
}

/** Take back a start made by mistake (only before any ball is logged). */
export function cancelInnings(s: CreaseSession): CreaseSession {
  const last = s.innings[s.innings.length - 1];
  if (!last || !isLive(last) || last.shots.length > 0) return s;
  return { ...s, innings: s.innings.slice(0, -1) };
}

export function pauseClock(s: CreaseSession, now: number): CreaseSession {
  return updateLast(s, (inn) =>
    isLive(inn) && !inn.pauses.some((p) => p.to === null)
      ? { ...inn, pauses: [...inn.pauses, { from: now, to: null }] }
      : null,
  );
}

export function resumeClock(s: CreaseSession, now: number): CreaseSession {
  return updateLast(s, (inn) =>
    isLive(inn) && inn.pauses.some((p) => p.to === null)
      ? {
          ...inn,
          pauses: inn.pauses.map((p) => (p.to === null ? { ...p, to: now } : p)),
        }
      : null,
  );
}

/** Log one ball faced and the runs off it (0 = dot). */
export function addShot(s: CreaseSession, runs: number): CreaseSession {
  return updateLast(s, (inn) =>
    isLive(inn) ? { ...inn, shots: [...inn.shots, Math.max(0, runs)] } : null,
  );
}

export function undoShot(s: CreaseSession): CreaseSession {
  return updateLast(s, (inn) =>
    isLive(inn) && inn.shots.length > 0
      ? { ...inn, shots: inn.shots.slice(0, -1) }
      : null,
  );
}

/**
 * End the live innings: out, or reaching the time cap ("carried the bat").
 * Any open pause is closed at the same moment.
 */
export function endInnings(
  s: CreaseSession,
  now: number,
  opts: { howOut?: HowOut | null; carriedBat?: boolean } = {},
): CreaseSession {
  return updateLast(s, (inn) => {
    if (!isLive(inn)) return null;
    let end = now;
    const pauses = inn.pauses.map((p) => (p.to === null ? { ...p, to: now } : p));
    const closed = { ...inn, pauses };
    const carried =
      !!opts.carriedBat ||
      (!!s.capSeconds && rawInningsMs({ ...closed, endedAt: now }, now) >= s.capSeconds * 1000);
    if (carried && s.capSeconds) {
      // Stamp the end at the instant the cap was reached.
      const capEnd = closed.startedAt + s.capSeconds * 1000 + pausedMs(closed, now);
      end = Math.min(now, capEnd);
    }
    return {
      ...closed,
      endedAt: end,
      howOut: carried ? null : (opts.howOut ?? null),
      carriedBat: carried,
    };
  });
}

/** Record how the last finished innings ended. */
export function setHowOut(s: CreaseSession, howOut: HowOut): CreaseSession {
  return updateLast(s, (inn) =>
    !isLive(inn) && !inn.carriedBat ? { ...inn, howOut } : null,
  );
}

/**
 * Undo an "out": put the last batter back in. The time between the out and the
 * undo is treated as a stoppage, so it never counts toward their clock.
 */
export function reopenInnings(s: CreaseSession, now: number): CreaseSession {
  return updateLast(s, (inn) =>
    inn.endedAt === null
      ? null
      : {
          ...inn,
          endedAt: null,
          howOut: null,
          carriedBat: false,
          pauses: [...inn.pauses, { from: inn.endedAt, to: now }],
        },
  );
}

/** Fisher–Yates shuffle (injectable RNG for tests). */
export function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Same crew, fresh draw, no innings. */
export function rematch(
  s: CreaseSession,
  rand: () => number = Math.random,
): CreaseSession {
  return { ...s, order: shuffle(s.players, rand), innings: [] };
}

/** m:ss (or h:mm:ss) from ms, floored to the second. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
